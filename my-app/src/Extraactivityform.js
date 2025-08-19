import React, { useState } from "react";

const Extraactivityform = ({ setCustomActivities }) => {
  const predefinedOptions = [
    { activity: "Robotics", day: "Friday", period: 2 },
    { activity: "Mass P.E.T (Yoga)", day: "Monday", period: 4 },
    { activity: "Mass P.E.T (Outing)", day: "Wednesday", period: 2 },
    { activity: "Dance Club", day: "Tuesday", period: 3 },
    { activity: "Music Class", day: "Thursday", period: 4 },
    { activity: "Coding Club", day: "Saturday", period: 5 }
  ];

  const [selectedOption, setSelectedOption] = useState(predefinedOptions[0]);
  const [customInput, setCustomInput] = useState("");
  const [activityList, setActivityList] = useState([]);

  const addPredefinedActivity = () => {
    const newList = [...activityList, selectedOption];
    setActivityList(newList);
    setCustomActivities(newList);
  };

  const addCustomActivity = () => {
   const regex = /(.*) on (\w+),\s*Period (\d+)/i;
  // const regex = /(.*)on\s*(\w+),?\s*period\s*(\d+)/i;



    const match = customInput.match(regex);
    if (match) {
      const activityObj = {
        activity: match[1].trim(),
        day: match[2].trim(),
        period: parseInt(match[3])
      };
      const newList = [...activityList, activityObj];
      setActivityList(newList);
      setCustomActivities(newList);
      setCustomInput("");
    } else {
      alert("Use format: Activity on Day, Period X");
    }
  };

  return (
      <div style={{ padding: "7px", border: "1px solid #ccc", borderRadius: "8px", width: "40%", maxWidth: "380px", background: "#f9f9f9" }}>
      <h3 style={{ marginBottom: "15px", color: "#333", textAlign: "center" }}>Let's add AI Touch </h3>

      {/* Dropdown selection */}
      <div style={{ display: "flex", alignItems: "center", marginBottom: "12px" }}>
        <select
          value={JSON.stringify(selectedOption)}
          onChange={(e) => setSelectedOption(JSON.parse(e.target.value))}
          style={{ flex: 1, padding: "8px", borderRadius: "4px", border: "1px solid #ccc" }}
        >
          {predefinedOptions.map((opt, idx) => (
            <option key={idx} value={JSON.stringify(opt)}>
              {`${opt.activity} on ${opt.day}, Period ${opt.period}`}
            </option>
          ))}
        </select>
        <button
          onClick={addPredefinedActivity}
          style={{ marginLeft: "10px", padding: "8px 12px", borderRadius: "4px", backgroundColor: "#2563eb", color: "#fff", border: "none", cursor: "pointer" }}
        >
          Add
        </button>
      </div>

      {/* Custom input */}
      <div style={{ display: "flex", alignItems: "center", marginBottom: "15px" }}>
        <input
          type="text"
          placeholder="ex...Dancing on Monday, Period 2"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          style={{ flex: 1, padding: "8px", borderRadius: "4px", border: "1px solid #ccc" }}
        />
        <button
          onClick={addCustomActivity}
          style={{ marginLeft: "10px", padding: "8px 12px", borderRadius: "4px", backgroundColor: "#10b981", color: "#fff", border: "none", cursor: "pointer" }}
        >
          Add
        </button>
      </div>

      {/* Preview list */}
      <div style={{ background: "#fff", padding: "10px", borderRadius: "6px", border: "1px solid #e5e7eb" }}>
        <h4 style={{ marginBottom: "10px", color: "#333" }}>Selected Activities:</h4>
        <ul style={{ paddingLeft: "20px" }}>
          {activityList.map((act, idx) => (
            <li key={idx} style={{ marginBottom: "6px", color: "#555" }}>
              {`${act.activity} on ${act.day}, Period ${act.period}`}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default Extraactivityform;
