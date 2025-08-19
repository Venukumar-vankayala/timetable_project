const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bodyParser = require('body-parser');
 
const   router = express.Router();
//   app.use(cors());
// app.use(express.json());
// GLOBAL DB HANDLE
let db; 
 
// HELPER: connect to a specific DB
const getDBConnection = async (schoolCode) => {
    try {
        console.log(`🔌 Attempting to connect to DB: ${schoolCode}`);
        const connection = await mysql.createConnection({
            host: '119.18.62.140',
            user: 'root',
            password: 'NavyAtagsoLnovA@$000',
            database: schoolCode,
        });
        console.log(`✅ Connected to DB: ${schoolCode}`);
        return connection;
    } catch (err) {
        console.error(`❌ Failed to connect to DB: ${schoolCode}`, err.message);
        throw err;
    }
};
 
// Middleware to ensure DB is connected
const ensureDB = (req, res, next) => {
    if (!db) {
        console.log("⚠️ DB middleware: Database not initialized");
        return res.status(500).json({
            message: "❌ Database not initialized. Use /api/school-init first."
        });
    }
    req.db = db;
    next();
};
 
 
// new function
function distributeSubjectsInTimetable(timetable) {
    for (const className in timetable) {
        for (const section in timetable[className]) {
            for (const day in timetable[className][section]) {
                const dayPeriods = timetable[className][section][day];
                for (let i = 0; i < dayPeriods.length; i++) {
                    const period = dayPeriods[i];
 
                    // Only process periods (not intervals)
                    if (!period.period || typeof period.subject !== 'string') continue;
 
                    const subjects = period.subject.split(',').map(s => s.trim());
 
                    if (subjects.length > 1) {
                        // Keep first subject in the original period
 
 
                        period.subject = subjects[0];
 
                        const remainingSubjects = subjects.slice(1);
 
                        // Distribute remaining subjects into free periods
                        for (let j = 0; j < dayPeriods.length && remainingSubjects.length > 0; j++) {
                            const candidate = dayPeriods[j];
                            if (
                                candidate.period &&
                                candidate.subject === "Free Period" &&
                                candidate.teacher === "Not Assigned"
                            ) {
                                candidate.subject = remainingSubjects.shift();
                                 candidate.teacher = period.teacher; // assign same teacher
                            }
                        }
                    }
                }
            }
        }
    }
    return timetable;
}
 
 
 
 
 
 
// Helper Functions
function getAvailableTeacher(periodSubject, assignedTeachers, relevantTeachers) {
    console.log(`🔍 Finding available teacher for subject: ${periodSubject}`);
    for (const teacherData of relevantTeachers) {
        if (
            teacherData.subject === periodSubject &&
            !assignedTeachers.has(teacherData.teacher)
        ) {
            console.log(`✅ Found available teacher: ${teacherData.teacher}`);
            return teacherData.teacher;
        }
    }
    console.log(`❌ No available teacher found for subject: ${periodSubject}`);
    return null;
}
 
 
 
 
async function getTeacherSubjects(db) {
    const sql = `
        SELECT name AS teacher_name, designation AS subject,
               teaches_to_1, teaches_to_2, teaches_to_3, teaches_to_4, teaches_to_5
        FROM management_login_creation
        WHERE user_type = 'teacher';
    `;
 
 
    try {
        console.log("🔍 Fetching teacher subjects...");
        const [rows] = await db.execute(sql);
        let teacherSubjects = [];
        rows.forEach(row => {
            for (let i = 1; i <= 5; i++) {
                const classId = row[`teaches_to_${i}`];
                if (classId !== null) {
                    teacherSubjects.push({
                        teacher: row.teacher_name,
                        subject: row.subject,
                        class_id: classId
                    });
                }
 
            }
        });
        console.log(`🎓 Found ${teacherSubjects.length} teacher-subject assignments`);
        return teacherSubjects;
    } catch (error) {
        console.error("❌ Error fetching teacher subjects:", error);
        throw error;
    }
}
 
 
 
 
 
 
 
function shuffleArray(array) {
    console.log("🔀 Shuffling array...");
    return array.sort(() => Math.random() - 0.5);
}
 
function formatTime(minutes) {
    let hours = Math.floor(minutes / 60);
    let mins = minutes % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}
 
function calculateEndTime(startTime, duration) {
    let [hours, minutes] = startTime.split(":").map(Number);
    minutes += duration;
    if (minutes >= 60) {
        hours += Math.floor(minutes / 60);
        minutes %= 60;
    }
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}
 
function calculatePeriodTimes(
    startTime,
    periodDuration,
    numberOfPeriods,
    morningIntervalDuration,
    morningIntervalAfter,
    lunchIntervalDuration,
    lunchIntervalAfter,
    afternoonIntervalDuration,
    afternoonIntervalAfter
) {
    if (!startTime) return [];
    let [hours, minutes] = startTime.split(":").map(Number);
    let currentMinutes = hours * 60 + minutes;
    let timetable = [];

    const formatTime = (mins) => {
        let h = Math.floor(mins / 60) % 24;
        let m = mins % 60;
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    };

    console.log(`\n⏰ Calculating period times based on:`);
    console.log(`- Start Time: ${startTime}`);
    console.log(`- Period Duration: ${periodDuration} minutes`);
    console.log(`- Total Periods: ${numberOfPeriods}`);
    console.log(`- Morning Interval: ${morningIntervalDuration} min after period ${morningIntervalAfter}`);
    console.log(`- Lunch Break: ${lunchIntervalDuration} min after period ${lunchIntervalAfter}`);
    console.log(`- Afternoon Interval: ${afternoonIntervalDuration} min after period ${afternoonIntervalAfter}`);

    for (let i = 1; i <= numberOfPeriods; i++) {
        // Period
        let periodStart = formatTime(currentMinutes);
        currentMinutes += periodDuration;
        let periodEnd = formatTime(currentMinutes);

        timetable.push({
            type: "period",
            period: i,
            startTime: periodStart,
            endTime: periodEnd,
        });

        // Morning break
        if (morningIntervalDuration > 0 && i === morningIntervalAfter) {
            let breakStart = periodEnd;
            currentMinutes += morningIntervalDuration;
            let breakEnd = formatTime(currentMinutes);
            timetable.push({
                type: "break",
                name: "Morning Break",
                startTime: breakStart,
                endTime: breakEnd,
            });
            console.log(`☕ Morning Break: ${breakStart} - ${breakEnd}`);
        }

        // Lunch break
        if (lunchIntervalDuration > 0 && i === lunchIntervalAfter) {
            let breakStart = periodEnd;
            currentMinutes += lunchIntervalDuration;
            let breakEnd = formatTime(currentMinutes);
            timetable.push({
                type: "break",
                name: "Lunch Break",
                startTime: breakStart,
                endTime: breakEnd,
            });
            console.log(`🍱 Lunch Break: ${breakStart} - ${breakEnd}`);
        }

        // Afternoon break
        if (afternoonIntervalDuration > 0 && i === afternoonIntervalAfter) {
            let breakStart = periodEnd;
            currentMinutes += afternoonIntervalDuration;
            let breakEnd = formatTime(currentMinutes);
            timetable.push({
                type: "break",
                name: "Afternoon Break",
                  afterPeriod: i, 
                startTime: breakStart,
                endTime: breakEnd,
            });
            console.log(`🍵 Afternoon Break: ${breakStart} - ${breakEnd}`);
        }
    }

    console.log("🗓️ Generated Period Schedule:");
    timetable.forEach(entry => {
        if (entry.type === "break") {
            console.log(`- ${entry.name}: ${entry.startTime} - ${entry.endTime}`);
        } else {
            console.log(`- Period ${entry.period}: ${entry.startTime} - ${entry.endTime}`);
        }
    });

    return timetable;
}

 
async function saveWeeklyTimetable(db, weeklyTimetable, lunchBreakTimeMap) {
    const query = `
        INSERT INTO UniqueTimetable (
    class_id, section_id, day,
    morning_interval_time, lunch_interval_time, afternoon_interval_time, evening_interval_time,
    period_1_subject, period_1_from_time, period_1_to_time,
    period_2_subject, period_2_from_time, period_2_to_time,
    period_3_subject, period_3_from_time, period_3_to_time,
    period_4_subject, period_4_from_time, period_4_to_time,
    period_5_subject, period_5_from_time, period_5_to_time,
    period_6_subject, period_6_from_time, period_6_to_time,
    period_7_subject, period_7_from_time, period_7_to_time,
    period_8_subject, period_8_from_time, period_8_to_time,
    period_9_subject, period_9_from_time, period_9_to_time,
    period_10_subject, period_10_from_time, period_10_to_time
  ) VALUES (
    ?, ?, ?,
    ?, ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?
  )
`;
 
    console.log("💾 Saving weekly timetable to database...");
 
    for (let class_id in weeklyTimetable) {
        console.log(`📚 Processing Class ID: ${class_id}`);
        for (let section in weeklyTimetable[class_id]) {
            console.log(`📝 Section: ${section}`);
            for (let day in weeklyTimetable[class_id][section]) {
                console.log(`🌞 Day: ${day}`);
                const timetable = weeklyTimetable[class_id][section][day];
                if (!timetable || timetable.length === 0) continue;
 
                const section_id = timetable[0]?.section || "Unknown";
 
 
 
 
                const formattedTimetable = Array.from({ length: 10 }, (_, i) => ({
                    subject: timetable[i]?.subject || "Free Period",
                    from_time: timetable[i]?.from_time || null,
                    to_time: timetable[i]?.to_time || null
                }));
                
 
 
 
 
                const values = [
                    class_id, section_id, day,
                    "09:30 AM",
                    // new code
                    lunchBreakTimeMap?.[class_id]?.[section_id]?.[day] || "12:30 PM",
 
                    //  "12:30 PM"
                     "03:00 PM", "05:00 PM",
                    ...formattedTimetable.flatMap(p => [p.subject, p.from_time, p.to_time])
                ];
 
                try {
                    await db.query(query, values);
                    console.log(`✅ Timetable saved for Class ${class_id}, Section ${section_id}, Day ${day}`);
                } catch (err) {
                    console.error(`❌ Error saving timetable for ${class_id}, Section ${section_id}, Day ${day}:`, err);
                }
            }
        }
    }
}
 
 
 
 
// ROUTES
 
/**
 * GET /api/getteacher
 * Fetches teachers based on schoolCode
 */
router.get("/api/getteacher", async (req, res) => {
    const schoolCode = req.query.schoolCode;
 
    if (!schoolCode) {
        return res.status(400).json({ message: "schoolCode is required" });
    }
 
    try {
        const db = await getDBConnection(schoolCode);
        const sql = `
            SELECT
                id, name AS teacher_name, designation AS subject,
                teaches_to_1, teaches_to_2, teaches_to_3, teaches_to_4, teaches_to_5
            FROM management_login_creation
            WHERE user_type = 'teacher';
        `;
 
        const [teachers] = await db.execute(sql);
        await db.end();
        
        if (!teachers || teachers.length === 0) {
            return res.status(404).json({ message: "No teachers found" });
        }
 
        res.json(teachers);
    } catch (error) {
        console.error("Error fetching teachers:", error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
});
 
 
 
 
 
 
/**
 * POST /api/school-init
 * Switches the global DB connection dynamically
 */
router.post('/school-init', async (req, res) => {
    const { schoolCode } = req.body;
    console.log("i am receiving school code ", schoolCode)
    console.log(`🎒 Received schoolCode from frontend: ${schoolCode}`);
 
    if (!schoolCode) {
        console.error('❌ Missing schoolCode in request body');
        return res.status(400).json({ message: 'schoolCode is required in request body' });
    }
 
    try {
        db = await getDBConnection(schoolCode); // update global connection
        console.log(`🔌 Updated global DB connection → ${schoolCode}`);
 
        // Optional sanity check
        const [tables] = await db.query('SHOW TABLES');
        console.log(`📂 Tables in '${schoolCode}':`, tables.map(t => Object.values(t)[0]));
 
        res.json({ message: `✅ Connected to ${schoolCode}`, tables });
    } catch (err) {
        console.error('❌ Error initializing school database:', err.message);
        res.status(500).json({ message: 'Failed to initialize school database', error: err.message });
    }
});
 
 
 
/**
 * POST /generatetimetable
 * Generates and saves timetable using the active DB connection
 */


// router.post('/generatetimetable', ensureDB, async (req, res) => {
//     console.log("here is generate timetable working")
//     const db = req.db;
//     console.log(`🔗 Working on DB: "${db.config.database}"`);
//     console.log("🎯 Starting timetable generation process...");
//     console.log("📥 Received Request Body:");
//     console.log(JSON.stringify(req.body, null, 2));

//     try {
//         let {
//             classes,
//             startTime,
//             periodDuration,
//             numberOfPeriods,
//             morningInterval,
//             morningIntervalAfter,
//             morningIntervalDuration,
//             afternoonInterval,
//             afternoonIntervalAfter,
//             afternoonIntervalDuration,
//             lunchIntervalDuration,
//             lunchInterval,
//             lunchIntervalAfter
//         } = req.body;

//         const adjustedLunchIntervalAfter = lunchIntervalAfter + 1;

//         if (!classes || classes.length === 0 || startTime == null || periodDuration == null ||
//             morningInterval == null || morningIntervalAfter == null || morningIntervalDuration == null ||
//             afternoonInterval == null || afternoonIntervalAfter == null || afternoonIntervalDuration == null ||
//             lunchIntervalAfter == null || lunchIntervalDuration == null || lunchInterval == null || numberOfPeriods == null) {
//             console.log("🚫 Validation failed: Missing required fields");
//             return res.status(400).json({ message: "Missing required fields" });
//         }

//         console.log("📊 Valid input received. Proceeding with timetable generation...");
//         const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
//         const teacherSubjects = await getTeacherSubjects(db);

//         if (!teacherSubjects || teacherSubjects.length === 0) {
//             return res.status(400).json({ message: "No teacher subjects available" });
//         }

//         let weeklyTimetable = {};

//         console.log("👩‍🏫 Generating timetable for each class...");
//         for (const classObj of classes) {
//             const { class_name, sections } = classObj;
//             weeklyTimetable[class_name] = {};
//             const sectionLabels = Array.from({ length: sections }, (_, i) => String.fromCharCode(65 + i));

//             // get unique subjects for this class
//             let relevantTeachers = teacherSubjects.filter(ts => ts.class_id == class_name);
//             let uniqueSubjects = [...new Map(relevantTeachers.map(ts => [ts.subject, ts])).values()];

//             // calculate timings once per class

// let periodTimes = calculatePeriodTimes(
//   startTime,
//   periodDuration,
//   numberOfPeriods,
//   morningIntervalDuration,
//   morningIntervalAfter,
//   lunchIntervalDuration,
//   lunchIntervalAfter,
//   afternoonIntervalDuration,
//   afternoonIntervalAfter
// );

// for (const section of sectionLabels) {
//   const sectionKey = `Section ${section}`;
//   weeklyTimetable[class_name][sectionKey] = {};

//   // ✅ Pick fixed subject ONCE per section
//   let fixedSubjectForSection = shuffleArray([...uniqueSubjects])[0];
//   console.log(`📌 Fixed subject for Class ${class_name} ${sectionKey} = ${fixedSubjectForSection.subject}`);

//   for (const day of days) {
//     weeklyTimetable[class_name][sectionKey][day] = [];

//     // shuffle daily subjects (excluding fixed one)
//     let remainingSubjects = uniqueSubjects.filter(s => s.subject !== fixedSubjectForSection.subject);
//     let shuffledRemaining = shuffleArray([...remainingSubjects]);

//      for (const slot of periodTimes) {
//   if (slot.type === "break") {
//     weeklyTimetable[class_name][sectionKey][day].push({
//       interval: slot.name,
//       teacher: "N/A",
//       from_time: slot.startTime,
//       to_time: slot.endTime,
//       section
//     });
//     continue;
//   }

//   // Teaching period
//   const period = slot.period;
//   let subject, teacher;

//   if (period === 1) {
//     subject = fixedSubjectForSection.subject;
//     teacher = fixedSubjectForSection.teacher;
//   } else {
//     let subjectEntry = shuffledRemaining[period - 2];
//     if (subjectEntry) {
//       subject = subjectEntry.subject;
//       teacher = subjectEntry.teacher;
//     } else {
//       subject = "Free Period";
//       teacher = "Not Assigned";
//     }
//   }

//   weeklyTimetable[class_name][sectionKey][day].push({
//     period,
//     subject,
//     teacher,
//     from_time: slot.startTime,
//     to_time: slot.endTime,
//     section
//   });
// }

//   }
// }


//         }

//         // Save with lunch break map
//         let lunchBreakTimeMap = {};
//         for (let class_id in weeklyTimetable) {
//             lunchBreakTimeMap[class_id] = {};
//             for (let section in weeklyTimetable[class_id]) {
//                 lunchBreakTimeMap[class_id][section] = {};
//                 for (let day in weeklyTimetable[class_id][section]) {
//                     const periods = weeklyTimetable[class_id][section][day];
//                     const lunchBreak = periods.find(p => p.interval === "Lunch Break");
//                     lunchBreakTimeMap[class_id][section][day] = lunchBreak ? lunchBreak.from_time : null;
//                 }
//             }
//         }

//         await saveWeeklyTimetable(db, weeklyTimetable, lunchBreakTimeMap);

//         console.log("🎉 Timetable generation completed successfully!");
//         res.json({
//             message: 'Weekly timetable generated successfully',
//             weeklyTimetable
//         });
//     } catch (error) {
//         console.error("❌ Error generating weekly timetable:", error);
//         res.status(500).json({ message: "Server error", error: error.message });
//     }
// });
 router.post('/generatetimetable', ensureDB, async (req, res) => {
  const db = req.db;
  console.log("🎯 Generating timetable...");

  try {
    let {
      classes,
      startTime,
      periodDuration,
      numberOfPeriods,
      morningIntervalDuration,
      morningIntervalAfter,
      lunchIntervalDuration,
      lunchIntervalAfter,
      afternoonIntervalDuration,
      afternoonIntervalAfter
    } = req.body;

    if (!classes || classes.length === 0) 
        return res.status(400).json({ message: "Classes required" });

    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const teacherSubjects = await getTeacherSubjects(db);
    if (!teacherSubjects || teacherSubjects.length === 0) 
        return res.status(400).json({ message: "No teacher subjects found" });

    const peActivities = ["Yoga", "Dancing", "Sports", "Meditation", "Swimming", "Music"];
    let weeklyTimetable = {};

    for (const classObj of classes) {
      const { class_name, sections } = classObj;
      weeklyTimetable[class_name] = {};
      const sectionLabels = Array.from({ length: sections }, (_, i) => String.fromCharCode(65 + i));

      let relevantTeachers = teacherSubjects.filter(ts => ts.class_id == class_name);
      let uniqueSubjects = [...new Map(relevantTeachers.map(ts => [ts.subject, ts])).values()];
      const periodTimes = calculatePeriodTimes(
        startTime,
        periodDuration,
        numberOfPeriods,
        morningIntervalDuration,
        morningIntervalAfter,
        lunchIntervalDuration,
        lunchIntervalAfter,
        afternoonIntervalDuration,
        afternoonIntervalAfter
      );

      for (const section of sectionLabels) {
        const sectionKey = `Section ${section}`;
        weeklyTimetable[class_name][sectionKey] = {};

        // Shuffle PE activities per section to get different activity order
        const shuffledPEActivities = shuffleArray([...peActivities]);

        let fixedSubjectForSection = shuffleArray([...uniqueSubjects])[0];

        for (const day of days) {
          weeklyTimetable[class_name][sectionKey][day] = [];
          let remainingSubjects = uniqueSubjects.filter(s => s.subject !== fixedSubjectForSection.subject);
          let shuffledRemaining = shuffleArray([...remainingSubjects]);

          for (const slot of periodTimes) {
            if (slot.type === "break") {
              weeklyTimetable[class_name][sectionKey][day].push({
                interval: slot.name,
                teacher: "N/A",
                from_time: slot.startTime,
                to_time: slot.endTime,
                section
              });
              continue;
            }

            const period = slot.period;
            let subject, teacher;

            if (period === 1) {
              // First period fixed
              subject = fixedSubjectForSection.subject;
              teacher = fixedSubjectForSection.teacher;
            } 
            else if (period === numberOfPeriods) {
              // Last period = Physical Education / Social Activity
              const activity = shuffledPEActivities[days.indexOf(day) % shuffledPEActivities.length];
              subject = `Physical Education – ${activity}`;

              // Fetch teacher dynamically for Physical Education
              const peTeacherEntry = teacherSubjects.find(ts =>
                  ts.subject === "Physical Education" && ts.class_id == class_name
              );
              teacher = peTeacherEntry ? peTeacherEntry.teacher : "Not Assigned";
            } 
            else {
              // Other periods
              let subjectEntry = shuffledRemaining[period - 2];
              if (subjectEntry) {
                subject = subjectEntry.subject;
                teacher = subjectEntry.teacher;
              } else {
                subject = "Free Period";
                teacher = "Not Assigned";
              }saveWeeklyTimetable
            }

            weeklyTimetable[class_name][sectionKey][day].push({
              period,
              subject,
              teacher,
              from_time: slot.startTime,
              to_time: slot.endTime,
              section
            });
          }
        }
      }
    }

    // Save timetable to DB
    let lunchBreakTimeMap = {};
    for (let class_id in weeklyTimetable) {
      lunchBreakTimeMap[class_id] = {};
      for (let section in weeklyTimetable[class_id]) {
        lunchBreakTimeMap[class_id][section] = {};
        for (let day in weeklyTimetable[class_id][section]) {
          const periods = weeklyTimetable[class_id][section][day];
          const lunchBreak = periods.find(p => p.interval === "Lunch Break");
          lunchBreakTimeMap[class_id][section][day] = lunchBreak ? lunchBreak.from_time : null;
        }
      }
    }

    await saveWeeklyTimetable(db, weeklyTimetable, lunchBreakTimeMap);
    console.log("🎉 Timetable generated successfully!");
    res.json({ message: "Weekly timetable generated successfully", weeklyTimetable });

  } catch (error) {
    console.error("❌ Error generating timetable:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
});








 
module.exports = router;
