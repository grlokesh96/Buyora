import { useStore } from "../store.jsx";
import { allProducts, imgUrl, formatRs } from "../lib/data.js";

export default function CartDrawer({ open, onClose, onCheckout }) {
    const { cartItems, changeQty, removeItem } = useStore();
    const total = cartItems.reduce(
        (s, i) => s + Number(i.subtotal || Number(i.price || 0) * Number(i.quantity || 0)),
        0
    );

    return (
        <>
            <div className={`drawer-overlay ${open ? "open" : ""}`} onClick={onClose} />
            <aside className={`cart-drawer ${open ? "open" : ""}`}>
                <div className="drawer-head">
                    <h3>Your Cart</h3>
                    <button className="drawer-close" onClick={onClose}>×</button>
                </div>

                <div className="cart-body">
                    {!cartItems.length ? (
                        <div className="empty-cart">
                            <div className="ec-icon">🛒</div>
                            <h3>Cart is empty</h3>
                            <p>Add some items to get started.</p>
                        </div>
                    ) : (
                        cartItems.map((item) => {
                            const p = allProducts.find((x) => x.id === item.product_id) || {};
                            const name = item.product_name || p.name || "Product";
                            const price = Number(item.price || p.price || 0);
                            const qty = Number(item.quantity || 1);
                            const img = item.product_image || (p.id ? imgUrl(p) : "");
                            return (
                                <div className="cart-item-row" key={item.product_id}>
                                    <div className="cart-item-img">
                                        {img && <img src={img} alt={name} />}
                                    </div>
                                    <div className="cart-item-info">
                                        <h4>{name}</h4>
                                        <div className="cart-item-price">{formatRs(price * qty)}</div>
                                        <div className="qty-ctrl">
                                            <button className="qty-btn" onClick={() => changeQty(item.product_id, -1)}>-</button>
                                            <span className="qty-val">{qty}</span>
                                            <button className="qty-btn" onClick={() => changeQty(item.product_id, 1)}>+</button>
                                            <button className="remove-btn" onClick={() => removeItem(item.product_id)}>Remove</button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="drawer-foot">
                    <div className="drawer-total">
                        <span>Total</span>
                        <strong>{formatRs(total)}</strong>
                    </div>
                    <button className="checkout-cta" disabled={!cartItems.length} onClick={onCheckout}>
                        Proceed to Checkout
                    </button>
                </div>
            </aside>
        </>
    );
}
