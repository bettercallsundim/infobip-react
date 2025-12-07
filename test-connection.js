const https = require('https');

const options = {
  hostname: 'lqk8nw.api.infobip.com',
  port: 443,
  path: '/calls/1/calls',
  method: 'GET',
  timeout: 10000
};

console.log('Testing connection to lqk8nw.api.infobip.com...');

const req = https.request(options, (res) => {
  console.log(`STATUS: ${res.statusCode}`);
  res.on('data', (chunk) => {
    console.log(`BODY: ${chunk}`);
  });
});

req.on('timeout', () => {
    console.error('Request timed out');
    req.destroy();
});

req.on('error', (e) => {
  console.error(`Problem with request: ${e.message}`);
});

req.end();
