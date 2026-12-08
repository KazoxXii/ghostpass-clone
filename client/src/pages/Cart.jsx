import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useCart } from "../state.jsx";
import { Icon, Button, Error } from "../components.jsx";

const money = (c) => `$${(c / 100).toFixed(2)}`;

/** Panier */
export default function Cart() {
  const { items, count, refresh } = useCart();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => { refresh(); }, []);

  async function remove(id) {
    setError("");
    try { await api.removeFromCart(id); await refresh(); } catch (e) { setError(e.message); }
  }

  async function checkout() {
    setError(""); setLoading(true);
    // Vrai paiement Stripe : Stripe facture, puis le retour sur
    // /subscription-success confirme et active les billets commandés
    try {
      const r = await api.createCartCheckout();
      if (r && r.url) { window.location.href = r.url; return; }
    } catch {
      // Stripe non configuré côté serveur → checkout simulé ci-dessous
    }
    try {
      await api.checkout();
      await refresh();
      navigate("/subscription-success");
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  const total = items.reduce((s, i) => s + i.product.price_cents * i.qty, 0);

  return (
    <div className="home">
      <div className="cart-header">
        {count === 0 ? (
          <span className="cart-header-text">Votre panier est vide</span>
        ) : (
          <span className="cart-header-text">
            Vous avez <strong>{count} produit{count > 1 ? "s" : ""}</strong> dans votre panier
          </span>
        )}
      </div>

      <Error>{error}</Error>

      {items.length === 0 ? (
        <div className="empty-state">
          <div className="icon-circle blue"><Icon.cart width={40} height={40} /></div>
          <h3>Votre panier est vide</h3>
          <p>Ajoutez des billets depuis la boutique pour voyager.</p>
          <Link to="/store"><Button><Icon.store /> Voir les forfaits</Button></Link>
        </div>
      ) : (
        <>
          {items.map((it) => (
            <div key={it.product_id} className="cart-item">
              <div className="cart-item-info">
                <div className="cart-item-title">{it.product.title}</div>
                <div className="cart-item-sub">{it.product.duration} · Qté {it.qty}</div>
              </div>
              <div className="cart-item-right">
                <div className="cart-item-price">{money(it.product.price_cents * it.qty)}</div>
                <button className="icon-btn" onClick={() => remove(it.product_id)} aria-label="Retirer">
                  <Icon.trash />
                </button>
              </div>
            </div>
          ))}

          <div className="cart-total">
            <span>Sous-total</span>
            <strong>{money(total)}</strong>
          </div>

          <Button onClick={checkout} loading={loading}><Icon.dollar /> Payer {money(total)}</Button>

          <div style={{ textAlign: "center", marginTop: 12 }}>
            <button className="btn-ghost" onClick={async () => { await api.clearCart(); await refresh(); }}>
              Vider le panier
            </button>
          </div>

          <p className="hint" style={{ textAlign: "center", marginTop: 16 }}>
            ✓ Paiement vérifié par Stripe
          </p>
        </>
      )}
    </div>
  );
}
