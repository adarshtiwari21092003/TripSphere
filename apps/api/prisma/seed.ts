import 'dotenv/config';
import {PrismaClient,Role} from '@prisma/client';
import bcrypt from 'bcryptjs';
const prisma=new PrismaClient();
async function main(){
 const passwordHash=await bcrypt.hash('TripSphere123!',10);
 const manager=await prisma.user.upsert({where:{email:'manager@tripsphere.demo'},update:{},create:{email:'manager@tripsphere.demo',name:'Demo Manager',passwordHash,role:Role.PROPERTY_MANAGER}});
 await prisma.user.upsert({where:{email:'traveler@tripsphere.demo'},update:{},create:{email:'traveler@tripsphere.demo',name:'Demo Traveler',passwordHash,role:Role.TRAVELER}});
 await prisma.user.upsert({where:{email:'admin@tripsphere.demo'},update:{},create:{email:'admin@tripsphere.demo',name:'Demo Admin',passwordHash,role:Role.ADMIN}});
 const p=await prisma.property.upsert({where:{slug:'azure-palms-goa'},update:{},create:{slug:'azure-palms-goa',name:'Azure Palms Resort',description:'A design-led coastal escape with calm gardens, sea-view suites and thoughtful hospitality.',destination:'Goa',country:'India',address:'Candolim, Goa',imageUrl:'https://images.unsplash.com/photo-1571896349842-33c89424de2d',rating:4.8,amenities:['Pool','Beach access','Wi-Fi','Breakfast'],managerId:manager.id}});
 const room=await prisma.roomType.findFirst({where:{propertyId:p.id,name:'Ocean View Suite'}});
 const r=room||await prisma.roomType.create({data:{propertyId:p.id,name:'Ocean View Suite',description:'King bed, balcony and ocean-inspired interiors.',capacity:2,totalUnits:8,baseRate:8499}});
 const days=[]; for(let i=0;i<180;i++){const d=new Date();d.setUTCHours(0,0,0,0);d.setUTCDate(d.getUTCDate()+i);days.push({roomTypeId:r.id,date:d,available:8});}
 for(const day of days) await prisma.inventoryDay.upsert({where:{roomTypeId_date:{roomTypeId:r.id,date:day.date}},update:{},create:day});
}
main().finally(()=>prisma.$disconnect());
