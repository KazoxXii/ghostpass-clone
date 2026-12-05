import { useEffect, useState } from "react";
import { api } from "../api.js";
import { useCart } from "../state.jsx";
import { Icon, Button, Error } from "../components.jsx";

const money = (c) => `$${(c / 100).toFixed(2)}`;

/** Boutique : forfaits */
export default function Store() {
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(true);
  const { refresh } = useCart();

  useEffect(() => {
    api.products()
      .then((r) => setProducts(r.products))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function add(p) {
    setError(""); setMsg("");
    try {
      await api.addToCart(p.id);
      await refresh();
      setMsg(`${p.title} ajouté au panier !`);
      setSelected(null);
      setTimeout(() => setMsg(""), 2500);
    } catch (e) { setError(e.message); }
  }

  if (loading) return <div className="home"><div className="panel"><p>Chargement...</p></div></div>;

  return (
    <div className="home">
      <Error>{error}</Error>
      {msg && <div className="success">{msg}</div>}

      <div className="pass-card" style={{ textAlign: "center" }}>
        <p className="label">Tu veux l'expérience complète ?</p>
        <p className="name" style={{ fontSize: 22 }}>Voir les forfaits</p>
        <p style={{ opacity: 0.85, fontSize: 14, margin: 0 }}>
          Achetez des billets et abonnements pour voyager.
        </p>
      </div>

      {products.map((p) => (
        <div key={p.id} className="product-card">
          <div className="product-head">
            <div className="product-info">
              <div className="product-title">{p.title}</div>
              <div className="product-duration">{p.duration}</div>
            </div>
            <div className="product-price">{money(p.price_cents)}</div>
          </div>
          <ul className="product-features">
            {p.features.map((f, i) => (
              <li key={i}><Icon.check className="feat-icon" /> {f}</li>
            ))}
          </ul>
          <button className="btn" onClick={() => setSelected(p)}>
            <Icon.cart /> Add to cart
          </button>
        </div>
      ))}

      {/* Modale détail produit */}
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelected(null)}>✕</button>
            <h3 style={{ color: "#164194", margin: "0 0 4px" }}>{selected.title}</h3>
            <p style={{ color: "#6b7280", fontSize: 14, marginTop: 0 }}>{selected.duration}</p>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#164194", marginBottom: 16 }}>
              {money(selected.price_cents)}
            </div>
            <ul className="product-features" style={{ marginBottom: 20 }}>
              {selected.features.map((f, i) => (
                <li key={i}><Icon.check className="feat-icon" /> {f}</li>
              ))}
            </ul>
            <Button onClick={() => add(selected)}><Icon.cart /> Add to cart</Button>
          </div>
        </div>
      )}
    </div>
  );
}
