import { createContext, useContext, useEffect, useState } from "react";
import { api } from "./api.js";

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------
export const SessionCtx = createContext(null);
export const useSession = () => useContext(SessionCtx);

// ---------------------------------------------------------------------------
// Panier (state global)
// ---------------------------------------------------------------------------
export const CartCtx = createContext(null);
export const useCart = () => useContext(CartCtx);

export function CartProvider({ children }) {
  const [count, setCount] = useState(0);
  const [items, setItems] = useState([]);

  const refresh = async () => {
    try {
      const r = await api.cart();
      setCount(r.count);
      setItems(r.items);
    } catch {
      setCount(0);
      setItems([]);
    }
  };

  useEffect(() => {
    if (localStorage.getItem("np_session")) refresh();
  }, []);

  return (
    <CartCtx.Provider value={{ count, items, refresh }}>
      {children}
    </CartCtx.Provider>
  );
}
