import {describe,it,expect} from 'vitest';
import request from 'supertest';
import {app} from './server';
describe('TripSphere API basics',()=>{
 it('exposes health endpoint',async()=>{const r=await request(app).get('/health');expect(r.status).toBe(200);expect(r.body.status).toBe('ok');});
 it('rejects invalid registration payload',async()=>{const r=await request(app).post('/api/v1/auth/register').send({email:'bad',password:'short',name:'x'});expect(r.status).toBe(400);});
 it('protects private reservations endpoint',async()=>{const r=await request(app).get('/api/v1/reservations/me');expect(r.status).toBe(401);});
});
