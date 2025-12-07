const https = require('https');
const fs = require('fs');
const path = require('path');

// Load environment variables from .env.local
const envPath = path.join(__dirname, '.env.local');
let env = {};
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const [key, value] = line.split('=');
    if (key && value) {
      env[key.trim()] = value.trim();
    }
  });
}

const apiKey = env.INFOBIP_API_KEY;
const baseUrl = env.INFOBIP_BASE_URL;
const appId = env.INFOBIP_APP_ID;

if (!apiKey || !baseUrl) {
  console.error('Error: INFOBIP_API_KEY or INFOBIP_BASE_URL not found in .env.local');
}

if (!appId) {
  console.warn('Warning: INFOBIP_APP_ID not found in .env.local. Required for In-App Calls (WebRTC).');
}

const cleanBaseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
const hostname = cleanBaseUrl.replace('https://', '').replace('http://', '');

const options = {
  hostname: hostname,
  path: '/calls/1/configurations',
  method: 'GET',
  headers: {
    'Authorization': `App ${apiKey}`,
    'Accept': 'application/json'
  }
};

console.log(`Fetching configurations from ${cleanBaseUrl}/calls/1/configurations...`);

const req = https.request(options, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      try {
        const response = JSON.parse(data);
        console.log('\nSuccess! Found configurations:');
        console.log(JSON.stringify(response, null, 2));

        if (response.results && response.results.length > 0) {
            console.log('\nRecommended Action:');
            console.log('Pick a "id" from the list above and update INFOBIP_CONFIG_ID in your .env.local file.');
        } else {
            console.log('\nNo configurations found. You may need to create one in the Infobip portal.');
        }
      } catch (e) {
        console.error('Error parsing response:', e);
      }
    } else {
      console.error(`\nRequest failed with status code: ${res.statusCode}`);
      console.error('Response:', data);
    }
  });
});

req.on('error', (e) => {
  console.error(`Problem with request: ${e.message}`);
});

req.end();
