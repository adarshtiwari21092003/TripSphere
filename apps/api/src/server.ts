import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { PrismaClient, Role, BookingStatus, PaymentStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { randomBytes } from 'crypto';

const prisma = new PrismaClient();
const app = express();
app.use(helmet());
app.use(cors({origin: process.env.WEB_ORIGIN || 'http://localhost:3000', credentials:true}));
app.use(express.json({limit:'1mb'}));
app.use(rateLimit({windowMs:60_000, max:120}));
app.use((req,res,next)=>{res.setHeader('X-Request-Id', req.headers['x-request-id']?.toString() || randomBytes(8).toString('hex')); next();});

type TokenUser = { id:string; role:Role };
declare global { namespace Express { interface Request { user?:TokenUser } } }
const auth = (req:express.Request,res:express.Response,next:express.NextFunction)=>{
  const token=req.headers.authorization?.replace(/^Bearer /,'');
  if(!token) return res.status(401).json({error:{code:'UNAUTHENTICATED',message:'Sign in required'}});
  try { req.user=jwt.verify(token, process.env.JWT_SECRET || 'local-only-secret') as TokenUser; next(); }
  catch { return res.status(401).json({error:{code:'INVALID_TOKEN',message:'Session is invalid or expired'}}); }
};
const allow = (...roles:Role[]) => (req:express.Request,res:express.Response,next:express.NextFunction)=>{
  if(!req.user || !roles.includes(req.user.role)) return res.status(403).json({error:{code:'FORBIDDEN',message:'Insufficient permissions'}});
  next();
};
const asyncRoute=(fn:(req:express.Request,res:express.Response)=>Promise<unknown>)=>(req:express.Request,res:express.Response,next:express.NextFunction)=>Promise.resolve(fn(req,res)).catch(next);
const dateOnly=(s:string)=>new Date(`${s}T00:00:00.000Z`);
const validDates=(a:Date,b:Date)=>a instanceof Date && b instanceof Date && !isNaN(+a) && !isNaN(+b) && a<b;
const eachDate=(a:Date,b:Date)=>{const out:Date[]=[]; for(let d=new Date(a);d<b;d.setUTCDate(d.getUTCDate()+1)) out.push(new Date(d)); return out;};

app.get('/health', (_req,res)=>{
  res.json({status:'ok',service:'tripsphere-api'});
});

app.get('/health/ready', asyncRoute(async(_req,res)=>{
  await prisma.$queryRaw`SELECT 1`;
  res.json({status:'ok',service:'tripsphere-api',database:'connected'});
}));
app.post('/api/v1/auth/register', asyncRoute(async(req,res)=>{
  const body=z.object({email:z.string().email(),password:z.string().min(10),name:z.string().min(2)}).parse(req.body);
  const email = body.email.toLowerCase();
  const existingUser = await prisma.user.findUnique({where:{email}});
  if(existingUser) {
    return res.status(409).json({error:{code:'EMAIL_EXISTS',message:'An account with this email already exists'}});
  }
  const passwordHash = await bcrypt.hash(body.password,12);
  const user = await prisma.user.create({
    data:{email,name:body.name,passwordHash}
  });
  res.status(201).json({id:user.id,email:user.email,name:user.name});
}));
app.post('/api/v1/auth/login', asyncRoute(async(req,res)=>{
  const body=z.object({email:z.string().email(),password:z.string()}).parse(req.body);
  const user=await prisma.user.findUnique({where:{email:body.email.toLowerCase()}});
  if(!user || !(await bcrypt.compare(body.password,user.passwordHash))) return res.status(401).json({error:{code:'BAD_CREDENTIALS',message:'Invalid email or password'}});
  const token=jwt.sign({id:user.id,role:user.role},process.env.JWT_SECRET || 'local-only-secret',{expiresIn:(process.env.JWT_EXPIRES_IN || '2h') as import('jsonwebtoken').SignOptions['expiresIn']});
  res.json({token,user:{id:user.id,name:user.name,email:user.email,role:user.role}});
}));
app.get('/api/v1/properties', asyncRoute(async(req,res)=>{
  const q=(req.query.q?.toString() || '').trim();
  const properties=await prisma.property.findMany({where:q?{OR:[{destination:{contains:q,mode:'insensitive'}},{name:{contains:q,mode:'insensitive'}}]}:{},include:{rooms:true},take:30,orderBy:{rating:'desc'}});
  res.json({data:properties});
}));
app.get('/api/v1/properties/:id', asyncRoute(async(req,res)=>{
  const property=await prisma.property.findUnique({where:{id:String(req.params.id)},include:{rooms:true}});
  if(!property) return res.status(404).json({error:{code:'NOT_FOUND',message:'Property not found'}});
  res.json({data:property});
}));
app.post('/api/v1/holds',auth,asyncRoute(async(req,res)=>{
  const body=z.object({roomTypeId:z.string().uuid(),checkIn:z.string(),checkOut:z.string(),guests:z.number().int().min(1).max(12),rooms:z.number().int().min(1).max(5).default(1)}).parse(req.body);
  const start=dateOnly(body.checkIn), end=dateOnly(body.checkOut);
  if(!validDates(start,end)) return res.status(400).json({error:{code:'INVALID_DATES',message:'Check-out must be after check-in'}});
  const result=await prisma.$transaction(async tx=>{
    const room=await tx.roomType.findUnique({where:{id:body.roomTypeId}});
    if(!room || body.guests>room.capacity*body.rooms) throw new Error('ROOM_UNAVAILABLE');
    const dates=eachDate(start,end);
    const rows=await tx.inventoryDay.findMany({where:{roomTypeId:room.id,date:{in:dates}},orderBy:{date:'asc'}});
    if(rows.length!==dates.length || rows.some(x=>x.available<body.rooms)) throw new Error('ROOM_UNAVAILABLE');
    for(const day of rows){
      const changed=await tx.inventoryDay.updateMany({where:{id:day.id,available:{gte:body.rooms}},data:{available:{decrement:body.rooms}}});
      if(changed.count!==1) throw new Error('ROOM_UNAVAILABLE');
    }
    const total=Number(room.baseRate)*dates.length*body.rooms;
    return tx.reservation.create({data:{reference:`TS-${randomBytes(4).toString('hex').toUpperCase()}`,userId:req.user!.id,roomTypeId:room.id,checkIn:start,checkOut:end,guests:body.guests,rooms:body.rooms,total,holdExpiresAt:new Date(Date.now()+Number(process.env.HOLD_TTL_MINUTES||10)*60_000)}});
  },{isolationLevel:'Serializable'});
  res.status(201).json({data:result});
}));
app.post('/api/v1/reservations/:id/confirm',auth,asyncRoute(async(req,res)=>{
  const key=req.header('Idempotency-Key') || '';
  if(key.length<8) return res.status(400).json({error:{code:'IDEMPOTENCY_KEY_REQUIRED',message:'Provide an Idempotency-Key header'}});
  const reservation=await prisma.reservation.findUnique({where:{id:String(req.params.id)},include:{payment:true}});
  if(!reservation || reservation.userId!==req.user!.id) return res.status(404).json({error:{code:'NOT_FOUND',message:'Reservation not found'}});
  if(reservation.status===BookingStatus.CONFIRMED) return res.json({data:reservation});
  if(reservation.status!==BookingStatus.HELD || !reservation.holdExpiresAt || reservation.holdExpiresAt<new Date()) return res.status(409).json({error:{code:'HOLD_EXPIRED',message:'Inventory hold expired'}});
  // Educational sandbox adapter: deterministic success unless simulateFailure=true.
  if(req.body?.simulateFailure===true) return res.status(402).json({error:{code:'PAYMENT_FAILED',message:'Sandbox payment was declined'}});
  const result=await prisma.$transaction(async tx=>{
    const existing=await tx.payment.findUnique({where:{idempotencyKey:key}});
    if(existing) return tx.reservation.findUnique({where:{id:String(req.params.id)}});
    const updated=await tx.reservation.updateMany({where:{id:String(req.params.id),userId:req.user!.id,status:BookingStatus.HELD,holdExpiresAt:{gt:new Date()}},data:{status:BookingStatus.CONFIRMED,holdExpiresAt:null}});
    if(updated.count!==1) throw new Error('HOLD_EXPIRED');
    await tx.payment.create({data:{reservationId:String(req.params.id),idempotencyKey:key,providerReference:`sandbox_${randomBytes(6).toString('hex')}`,amount:reservation.total,status:PaymentStatus.SUCCEEDED}});
    return tx.reservation.findUnique({where:{id:String(req.params.id)}});
  },{isolationLevel:'Serializable'});
  res.json({data:result,paymentMode:'sandbox'});
}));
app.post('/api/v1/reservations/:id/cancel',auth,asyncRoute(async(req,res)=>{
  const result=await prisma.$transaction(async tx=>{
    const booking=await tx.reservation.findUnique({where:{id:String(req.params.id)},include:{payment:true}});
    if(!booking || booking.userId!==req.user!.id) throw new Error('NOT_FOUND');
    if(booking.status===BookingStatus.CANCELLED) return booking;
    if(booking.status!==BookingStatus.CONFIRMED && booking.status!==BookingStatus.HELD) throw new Error('INVALID_STATE');
    const dates=eachDate(booking.checkIn,booking.checkOut);
    for(const day of dates) await tx.inventoryDay.updateMany({where:{roomTypeId:booking.roomTypeId,date:day},data:{available:{increment:booking.rooms}}});
    const updated=await tx.reservation.update({where:{id:booking.id},data:{status:BookingStatus.CANCELLED}});
    if(booking.payment?.status===PaymentStatus.SUCCEEDED){
      await tx.payment.update({where:{id:booking.payment.id},data:{status:PaymentStatus.REFUNDED}});
      await tx.cancellation.create({data:{reservationId:booking.id,reason:String(req.body?.reason||'Customer request'),refundAmount:booking.total}});
    }
    return updated;
  });
  res.json({data:result,refundMode:'sandbox'});
}));
app.get('/api/v1/reservations/me',auth,asyncRoute(async(req,res)=>{
  const data=await prisma.reservation.findMany({where:{userId:req.user!.id},include:{roomType:{include:{property:true}},payment:true},orderBy:{createdAt:'desc'}});
  res.json({data});
}));
app.get('/api/v1/manager/reservations',auth,allow(Role.PROPERTY_MANAGER,Role.SUPPORT,Role.ADMIN),asyncRoute(async(req,res)=>{
  const data=await prisma.reservation.findMany({include:{roomType:{include:{property:true}},user:{select:{name:true,email:true}}},orderBy:{createdAt:'desc'},take:100});
  res.json({data});
}));
app.post('/api/v1/holds/expire',auth,allow(Role.ADMIN,Role.SUPPORT),asyncRoute(async(_req,res)=>{
  const expired=await prisma.reservation.findMany({where:{status:BookingStatus.HELD,holdExpiresAt:{lt:new Date()}},include:{roomType:true}});
  let released=0;
  for(const booking of expired){
    await prisma.$transaction(async tx=>{
      const changed=await tx.reservation.updateMany({where:{id:booking.id,status:BookingStatus.HELD,holdExpiresAt:{lt:new Date()}},data:{status:BookingStatus.EXPIRED}});
      if(changed.count){
        for(const day of eachDate(booking.checkIn,booking.checkOut)) await tx.inventoryDay.updateMany({where:{roomTypeId:booking.roomTypeId,date:day},data:{available:{increment:booking.rooms}}});
        released++;
      }
    });
  }
  res.json({released});
}));
app.use((err:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
  if(err instanceof z.ZodError) return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Please check the submitted fields',details:err.issues.map(x=>({path:x.path,message:x.message}))}});
  const message=err instanceof Error?err.message:'Unexpected error';
  const code=message==='ROOM_UNAVAILABLE'?409:message==='NOT_FOUND'?404:message==='INVALID_STATE'?409:500;
  res.status(code).json({error:{code:code===500?'INTERNAL_ERROR':message,message:code===500?'An unexpected error occurred':message}});
});
const port=Number(process.env.PORT||process.env.API_PORT||4000);
if(require.main===module) app.listen(port,()=>console.log(`TripSphere API listening on ${port}`));
export {app,prisma};
