import { useState } from "react";
import { api } from "../api.js";

/**
 * /dev — « DEV - Check Pass Expiry »
 * Reproduction exacte du composant QA de l'original (bundle GhostPass) :
 * vérifie un day-pass par email via GET /users/day-pass-status.php?userEmail=
 * Styles en inline identiques (encadré rouge, panneaux vert/rouge).
 */
const planLabel = (type) => {
  switch (type) {
    case "monthly":
    case "subscription": return "Monthly";
    case "quarterly": return "Quarterly";
    case "semiannual": return "Semiannual";
    case "yearly": return "Yearly";
    default: return "24 Hour Pass";
  }
};
const daysLeft = (iso) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);

export default function Dev() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const check = async () => {
    if (!email.trim()) { setError("Please enter an email"); return; }
    setLoading(true);
    setError("");
    setData(null);
    try {
      const s = await api.dayPassStatusEmail(email.trim());
      setData(s);
      if (!s.has_active_pass) setError("No active pass found for this email");
    } catch (e) {
      setError("Error fetching pass data: " + (e instanceof Error ? e.message : "Unknown error"));
    } finally {
      setLoading(false);
    }
  };

  const p = data && data.has_active_pass && data.pass;

  return (
    <div style={{ maxWidth: "600px", margin: "50px auto", padding: "20px", border: "2px solid red", borderRadius: "8px", backgroundColor: "#ffe6e6", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <h1 style={{ color: "#d32f2f" }}>DEV - Check Pass Expiry</h1>
      <p style={{ color: "red", fontWeight: "bold" }}>⚠️ This page should be removed before production!</p>

      <div style={{ marginBottom: "20px" }}>
        <input
          type="email"
          placeholder="Enter customer email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyPress={(e) => e.key === "Enter" && check()}
          style={{ width: "100%", padding: "12px", marginBottom: "10px", fontSize: "16px", boxSizing: "border-box", borderRadius: "4px", border: "1px solid #ccc" }}
        />
        <button
          onClick={check}
          disabled={loading}
          style={{ width: "100%", padding: "12px", fontSize: "16px", backgroundColor: "#007bff", color: "white", border: "none", borderRadius: "4px", cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.6 : 1, fontWeight: "bold" }}
        >
          {loading ? "Checking..." : "Check Pass"}
        </button>
      </div>

      {error && (
        <div style={{ padding: "12px", backgroundColor: "#ffcdd2", color: "#c62828", borderRadius: "4px", marginBottom: "20px", border: "1px solid #ef5350" }}>
          {error}
        </div>
      )}

      {p && (
        <div style={{ padding: "20px", backgroundColor: "#c8e6c9", borderRadius: "8px", border: "2px solid #4caf50" }}>
          <h2 style={{ color: "#1b5e20", marginTop: 0 }}>Active Pass Found</h2>
          <div style={{ marginBottom: "15px" }}>
            <p style={{ margin: "8px 0", fontSize: "14px", color: "#333" }}><strong>Email:</strong> {email}</p>
            <p style={{ margin: "8px 0", fontSize: "14px", color: "#333" }}><strong>Plan:</strong> {planLabel(p.product_type)}</p>
            <p style={{ margin: "8px 0", fontSize: "14px", color: "#333" }}><strong>Purchased:</strong> {new Date(p.purchased_at).toLocaleDateString()}</p>
            <p style={{ margin: "8px 0", fontSize: "14px", color: "#333" }}><strong>Expires:</strong> {new Date(p.expires_at).toLocaleDateString()}</p>
          </div>
          <div style={{ padding: "15px", backgroundColor: "#fff", borderRadius: "4px", textAlign: "center", border: "1px solid #4caf50" }}>
            <div style={{ fontSize: "32px", fontWeight: "bold", color: "#2e7d32" }}>{daysLeft(p.expires_at)} days</div>
            <div style={{ fontSize: "14px", color: "#666" }}>remaining</div>
          </div>
        </div>
      )}

      <div style={{ marginTop: "30px", fontSize: "12px", color: "#666", borderTop: "1px solid #ccc", paddingTop: "15px" }}>
        <p><strong>Quick test emails:</strong></p>
        <ul style={{ marginTop: "5px" }}>
          <li>quindiaraphael2@gmail.com</li>
          <li>rayan75644545@gmail.com</li>
        </ul>
      </div>
    </div>
  );
}
