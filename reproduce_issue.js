
const http = require('http');
const fs = require('fs');

const PORT = 3001;

// Helper to make requests (method defaults to POST but can be overridden)
async function request(path, body, headers = {}, method = 'POST') {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: PORT,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                ...headers
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(data);
                    resolve({ status: res.statusCode, headers: res.headers, body: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, headers: res.headers, body: data });
                }
            });
        });

        req.on('error', reject);

        if (body && (method === 'POST' || method === 'PUT')) {
            req.write(JSON.stringify(body));
        }

        req.end();
    });
}


function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function run() {
    console.log(`1. Sending Login Request to port ${PORT}...`);
    let sessionId;
    let otp;

    try {
        const loginRes = await request('/auth/login', { email: "diyamaheshwari99@gmail.com", password: "password123" });
        console.log("Login Response:", loginRes.body);

        if (!loginRes.body.loginSessionId) {
            console.error("Failed to get loginSessionId.");
            return;
        }

        sessionId = loginRes.body.loginSessionId;
        console.log(`Session ID: ${sessionId}`);

        // Read OTP
        await sleep(2000);
        if (!fs.existsSync('server_debug.log')) {
            console.error("server_debug.log not found!");
            return;
        }

        const logContent = fs.readFileSync('server_debug.log', 'utf8');
        const logLines = logContent.split('\n');
        for (const line of logLines) {
            if (line.includes(`Session ${sessionId} generated`)) {
                const m = line.match(/OTP: (\d+)/);
                if (m) otp = m[1];
            }
        }

        if (!otp) {
            console.error("OTP not found.");
            return;
        }
        console.log(`Found OTP: ${otp}`);

        console.log("2. Verifying OTP...");
        const verifyRes = await request('/auth/verify-otp', { loginSessionId: sessionId, otp: otp });
        console.log("Verify Status:", verifyRes.status);

        let sessionCookie = null;
        if (verifyRes.headers['set-cookie']) {
            console.log("Cookies set:", verifyRes.headers['set-cookie']);
            sessionCookie = verifyRes.headers['set-cookie'][0].split(';')[0];
            console.log("Captured Cookie:", sessionCookie);
        } else {
            console.error("No Set-Cookie header found! Task 2 incomplete.");
        }

        if (verifyRes.status === 200 && sessionCookie) {
            console.log("Task 2 PASSED: OTP verified and cookie set.");
        } else {
            console.log("Task 2 FAILED.");
        }

        let accessToken = null;
        if (sessionCookie) {
            console.log("3. Requesting Token (Task 3)...");
            const tokenRes = await request('/auth/token', {}, {
                'Cookie': sessionCookie
            });
            console.log("Token Response Status:", tokenRes.status);
            console.log("Token Response Body:", tokenRes.body);

            if (tokenRes.status === 200 && tokenRes.body.access_token) {
                console.log("Task 3 PASSED: Token received.");
                accessToken = tokenRes.body.access_token;
            } else {
                console.log("Task 3 FAILED.");
            }
        }

        if (accessToken) {
            console.log("4. Accessing Protected Route (Task 4)...");
            const protectedRes = await request('/protected', null, {
                'Authorization': `Bearer ${accessToken}`
            }, 'GET');

            console.log("Protected Response Status:", protectedRes.status);
            console.log("Protected Response Body:", protectedRes.body);

            if (protectedRes.status === 200 && protectedRes.body.success_flag) {
                console.log("Task 4 PASSED: Success Flag Received: " + protectedRes.body.success_flag);
            } else {
                console.log("Task 4 FAILED.");
            }
        }

    } catch (err) {
        console.error("Error running script:", err);
    }
}

run().catch(console.error);
