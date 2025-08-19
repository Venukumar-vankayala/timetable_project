// const express = require('express');
// const mysql = require('mysql2/promise');
// //  const cors = require('cors');
// const bodyParser = require('body-parser');
 
// const   router = express.Router();
// const app = express();
// const cors = require('cors');
// // app.use(express.json());
// // app.use(cors({ origin: 'http://localhost:4000' }));

// // GLOBAL DB HANDLE
// let db; // will point to the current school's connection
 
// // HELPER: connect to a specific DB
// const getDBConnection = async (schoolCode) => {
//     try {
//         console.log(`🔌 Attempting to connect to DB: ${schoolCode}`);
//         const connection = await mysql.createConnection({
//             host: '119.18.62.140',
//             user: 'root',
//             password: 'NavyAtagsoLnovA@$000',
//             database: schoolCode,
//         });
//         console.log(`✅ Connected to DB: ${schoolCode}`);
//         return connection;
//     } catch (err) {
//         console.error(`❌ Failed to connect to DB: ${schoolCode}`, err.message);
//         throw err;
//     }
// };
 
// // Middleware to ensure DB is connected
// const ensureDB = (req, res, next) => {
//     if (!db) {
//         console.log("⚠️ DB middleware: Database not initialized");
//         return res.status(500).json({
//             message: "❌ Database not initialized. Use /api/school-init first."
//         });
//     }
//     req.db = db;
//     next();
// };

// const timetableRouter = require('./router/timetable')
// // app.use('/api , timetableRouter')

// const PORT = 4000;
// app.listen(PORT, () => {
//   console.log(`\n🚀 Server running at http://localhost:${PORT}`);

// });

const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bodyParser = require('body-parser');

const timetableRouter = require('./router/timetable');
const app = express();
const PORT = 4000;

// Middleware
app.use(cors({ origin: 'http://localhost:3000' })); // adjust to frontend port
app.use(express.json()); // parse JSON requests
app.use(bodyParser.urlencoded({ extended: true }));

// GLOBAL DB HANDLE
let db;

// Connect to specific school DB
const getDBConnection = async (schoolCode) => {
    try {
        console.log(`🔌 Connecting to DB: ${schoolCode}`);
        const connection = await mysql.createConnection({
            host: '119.18.62.140',
            user: 'root',
            password: 'NavyAtagsoLnovA@$000',
            database: schoolCode,
        });
        console.log(`✅ Connected to DB: ${schoolCode}`);
        return connection;
    } catch (err) {
        console.error(`❌ DB Connection Failed: ${err.message}`);
        throw err;
    }
};

// Middleware to ensure DB is set
const ensureDB = (req, res, next) => {
    if (!db) {
        return res.status(500).json({ message: "❌ DB not initialized. Call /api/school-init first." });
    }
    req.db = db;
    next();
};


// Routes
app.use('/api', timetableRouter);

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});
