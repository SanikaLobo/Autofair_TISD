const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');

async function test() {
  try {
    // 0. Register user if not exists
    try {
      await axios.post('http://localhost:5001/api/auth/register', {
        name: 'Test User',
        email: 'user@test.com',
        password: 'Password@123',
        phone: '9999999999'
      });
      console.log('User registered successfully');
    } catch (regErr) {
      console.log('Registration error:', regErr.response ? regErr.response.data : regErr.message);
    }

    // 1. Login to get token
    const loginRes = await axios.post('http://localhost:5001/api/auth/login', {
      email: 'user@test.com',
      password: 'Password@123'
    });
    const cookie = loginRes.headers['set-cookie'][0];
    
    // 2. Submit complaint
    const form = new FormData();
    form.append('type', 'fare');
    form.append('categories', JSON.stringify(['overcharging']));
    form.append('autoPlate', 'MH 12 AB 1234');
    form.append('description', 'Test complaint');
    
    const res = await axios.post('http://localhost:5001/api/complaints', form, {
      headers: {
        ...form.getHeaders(),
        Cookie: cookie
      }
    });
    console.log('Success:', res.data);
  } catch (err) {
    console.error('Error:', err.response ? err.response.data : err.message);
  }
}
test();
