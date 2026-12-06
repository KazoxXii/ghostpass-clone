import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { Icon, Button, Error, Success } from "../../components.jsx";

/** Attribution de crédits */
export default function Credits() {
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const load = () => api.adminCredits().then((r) => setUsers(r.users)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function award(e) {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      await api.awardCredits({ email, amount: Number(amount), note });
      await load(); setMsg("Credits Awarded Successfully!"); setEmail(""); setAmount(""); setNote("");
      setTimeout(() => setMsg(""), 3000);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  return (
    <div className="home">
      <h2 className="admin-h2">Credits</h2>
      <p className="hint" style={{ marginBottom: 16 }}>
        Award credits to users with email notifications — credits are applied automatically at checkout.
      </p>

      <Error>{error}</Error>
      <Success>{msg}</Success>

      <form onSubmit={award} className="panel">
        <h3><Icon.dollar /> Ajouter solde</h3>
        <div className="field">
          <label>Email de l'utilisateur</label>
          <div className="input-wrap">
            <input type="email" list="user-emails" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            <datalist id="user-emails">
              {users.map((u) => <option key={u.id} value={u.email} />)}
            </datalist>
          </div>
        </div>
        <div className="field">
          <label>Montant (cents)</label>
          <div className="input-wrap">
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required min="1" placeholder="500" />
          </div>
        </div>
        <div className="field">
          <label>Notes (optionnel)</label>
          <div className="input-wrap">
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Remboursement, bonus..." />
          </div>
        </div>
        <Button type="submit" loading={loading}><Icon.plus /> Ajouter solde</Button>
        <p className="hint" style={{ marginTop: 10 }}>
          • User receives an automatic email notification • Credits are added directly to the user's account
        </p>
      </form>

      <div className="panel">
        <h3><Icon.users /> Solde des utilisateurs</h3>
        {users.map((u) => (
          <div key={u.id} className="list-row">
            <div>
              <div style={{ fontWeight: 600 }}>{u.name}</div>
              <div className="hint">{u.email}</div>
            </div>
            <strong style={{ color: "var(--brand)" }}>{((u.credits || 0) / 100).toFixed(2)} $</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
