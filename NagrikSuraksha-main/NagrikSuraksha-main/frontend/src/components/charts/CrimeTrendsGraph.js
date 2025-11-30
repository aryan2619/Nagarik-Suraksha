import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Chart } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

const CrimeBreakdownChart = () => {
  const labels = [
    "Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"
  ];
  const allCrimeTypes = [
    "Theft","Assault","Vandalism","Fraud","Harassment","Traffic Violation","Noise Complaint","Other"
  ];
  const crimeColors = {
    "Theft":"rgba(40, 167, 69, 0.8)",
    "Assault":"rgba(220, 53, 69, 0.8)",
    "Vandalism":"rgba(108, 117, 125, 0.8)",
    "Fraud":"rgba(255, 193, 7, 0.8)",
    "Harassment":"rgba(23, 162, 184, 0.8)",
    "Traffic Violation":"rgba(0, 123, 255, 0.8)",
    "Noise Complaint":"rgba(111, 66, 193, 0.8)",
    "Other":"rgba(52, 58, 64, 0.8)"
  };

  const mountedRef = useRef(true);
  const serverDataRef = useRef(Array.from({length:12},()=>Array(allCrimeTypes.length).fill(0)));

  const emptyCounts = useMemo(()=>Array.from({length:12},()=>Array(allCrimeTypes.length).fill(0)),[]);
  const [monthlyCrimeData,setMonthlyCrimeData] = useState(emptyCounts);
  const [averageSeverityScore,setAverageSeverityScore] = useState(Array(12).fill(0));

  const API_BASE = (window.__API_BASE__ || process.env.REACT_APP_API_BASE_URL || "").replace(/\/$/,"");

  // Helper to normalize strings (Translator)
  const normalizeType = (val) => {
    if (!val) return "Other";
    const s = String(val).trim().toLowerCase();
    if (["theft","steal","robbery"].some(k => s.includes(k))) return "Theft";
    if (["assault","attack","violence"].some(k => s.includes(k))) return "Assault";
    if (["vandal","damage","graffiti"].some(k => s.includes(k))) return "Vandalism";
    if (["fraud","scam","cheat"].some(k => s.includes(k))) return "Fraud";
    if (["harass","abuse","bully"].some(k => s.includes(k))) return "Harassment";
    
    // 👇👇 YAHAN MATCH HOGA "traffic" -> "Traffic Violation" 👇👇
    if (["traffic","violation","signal","speed"].some(k => s.includes(k))) return "Traffic Violation";
    if (["noise","loud","disturb"].some(k => s.includes(k))) return "Noise Complaint";
    
    const exact = allCrimeTypes.find(t => t.toLowerCase() === s);
    return exact || "Other";
  };

  // --- CORE FUNCTION: RE-CALCULATE EVERYTHING ---
  const syncData = () => {
    const mergedCounts = serverDataRef.current.map(row => [...row]);
    const sevSums = Array(12).fill(0);
    const sevCounts = Array(12).fill(0);

    const history = JSON.parse(localStorage.getItem("crimeGraphHistory") || "[]");
    
    history.forEach(item => {
        // 👇👇 FIX IS HERE: Pehle normalize karo, fir index dhoondo 👇👇
        const correctType = normalizeType(item.type || "Other");
        
        let typeIndex = allCrimeTypes.indexOf(correctType);
        if (typeIndex === -1) typeIndex = 7; // Default to Other if still not found

        const m = item.month !== undefined ? item.month : new Date().getMonth();
        
        mergedCounts[m][typeIndex] += 1;

        if (item.severity) {
            sevSums[m] += Number(item.severity);
            sevCounts[m] += 1;
        }
    });

    setMonthlyCrimeData(mergedCounts);

    setAverageSeverityScore(prev => {
        const newScores = sevSums.map((sum, i) => {
            return sevCounts[i] > 0 ? (sum / sevCounts[i]) : 0;
        });
        return newScores;
    });
  };

  const fetchData = async () => {
    try {
      const response = await fetch(`${API_BASE}/api/analytics/crime-trends`);
      if (response.ok && mountedRef.current) {
         syncData();
      }
    } catch (error) {
      console.error("Failed to fetch crime trends", error);
    }
  };

  const handleEvent = () => {
      syncData();
  };

  useEffect(() => {
    mountedRef.current = true;
    fetchData();
    syncData();
    window.addEventListener("CRIME_REPORT_SUBMITTED", handleEvent);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("CRIME_REPORT_SUBMITTED", handleEvent);
    };
  }, []);

  const barDatasets = useMemo(()=>allCrimeTypes.map((type,typeIndex)=>({
    type:"bar",
    label:type,
    data:labels.map((_,monthIndex)=>monthlyCrimeData[monthIndex]?.[typeIndex]||0),
    backgroundColor:crimeColors[type],
    yAxisID:"y",
    borderWidth:0,
    inflateAmount:-0.5,
    barPercentage:0.8,
    categoryPercentage:0.8
  })),[allCrimeTypes,labels,monthlyCrimeData,crimeColors]);

  const data = useMemo(()=>({
    labels,
    datasets:[
      ...barDatasets,
      {
        type:"line",
        label:"Average Severity Score",
        data:averageSeverityScore,
        borderColor:"rgba(249, 115, 22, 1)",
        backgroundColor:"rgba(249, 115, 22, 0.2)",
        pointStyle:"circle",
        pointRadius:5,
        pointHoverRadius:7,
        tension:0.3,
        yAxisID:"y1"
      }
    ]
  }),[labels,barDatasets,averageSeverityScore]);

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: { display: true, text: "Monthly Crime Breakdown & Severity", font: { size: 18 } },
      legend: { position: "bottom", labels: { usePointStyle: true } },
      tooltip: { mode: "index", intersect: false }
    },
    scales: {
      x: { stacked: true, grid: { display: false } },
      y: {
        type: "linear",
        display: true,
        position: "left",
        beginAtZero: true,
        stacked: true,
        suggestedMax: 10,
        grid: { display: false }
      },
      y1: {
        type: "linear",
        display: true,
        position: "right",
        beginAtZero: true,
        max: 10,
        grid: { drawOnChartArea: false }
      }
    }
  };

  return (
    <div style={{
      background: "#ffffff",
      padding: "1.5rem",
      borderRadius: "1rem",
      boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
      margin: "1rem",
      height: "500px",
      display: "flex",
      flexDirection: "column"
    }}>
      <div style={{ flexGrow: 1, position: "relative" }}>
        <Chart type="bar" data={data} options={options} />
      </div>
    </div>
  );
};

export default CrimeBreakdownChart;