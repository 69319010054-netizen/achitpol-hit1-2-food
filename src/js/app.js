import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// 1. ตั้งค่า Firebase Config (นำค่าจริงจาก Firebase Console มาวางตรงนี้)
const firebaseConfig = {
   apiKey: "AIzaSyBW9BTlX99vofjYDWz5ClwLDnpkfUlWrhg",
  authDomain: "db-achitpol.firebaseapp.com",
  projectId: "db-achitpol",
  storageBucket: "db-achitpol.firebasestorage.app",
  messagingSenderId: "938327821685",
  appId: "1:938327821685:web:672dcca9aaf988ee84d73c",
  measurementId: "G-5Z6627C5W2"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const ordersRef = collection(db, "canteen_orders");

// ข้อมูลเมนูอาหารตัวอย่าง
const MENU_ITEMS = [
  { id: 1, name: "ข้าวกะเพราหมูสับไข่ดาว", shop: "ร้านป้าศรีตามสั่ง", price: 50, emoji: "🍳" },
  { id: 2, name: "ข้าวมันไก่ต้ม + น้ำซุป", shop: "ร้านเจ๊หมวยข้าวมันไก่", price: 45, emoji: "🍗" },
  { id: 3, name: "ก๋วยเตี๋ยวเรือหมูน้ำตก", shop: "ร้านเตี๋ยวเรืออยุธยา", price: 40, emoji: "🍜" },
  { id: 4, name: "ข้าวหมูแดงหมูกรอบ", shop: "ร้านนายฮง", price: 55, emoji: "🥩" },
  { id: 5, name: "สุกี้แห้งรวมมิตร", shop: "ร้านสุกี้จานด่วน", price: 50, emoji: "🍲" },
  { id: 6, name: "ชาไทยเย็นหวานน้อย", shop: "ร้านน้ำป้าติ๋ม", price: 25, emoji: "🧋" }
];

let cart = [];

// ==========================================
// ส่วนที่ 1: หน้าสั่งอาหารและจองคิว (index.html)
// ==========================================
const menuListEl = document.getElementById("menu-list");
const cartItemsEl = document.getElementById("cart-items");
const totalPriceEl = document.getElementById("total-price");
const orderForm = document.getElementById("order-form");

if (menuListEl) {
  renderMenu();
}

function renderMenu() {
  menuListEl.innerHTML = MENU_ITEMS.map(
    (item) => `
    <div class="menu-item">
      <div>
        <div class="menu-emoji">${item.emoji}</div>
        <div class="menu-title">${item.name}</div>
        <div class="menu-shop">${item.shop}</div>
      </div>
      <div class="menu-footer">
        <span class="price">${item.price} ฿</span>
        <button type="button" class="btn btn-primary btn-sm" onclick="window.addToCart(${item.id})">
          + เพิ่ม
        </button>
      </div>
    </div>
  `
  ).join("");
}

window.addToCart = (id) => {
  const item = MENU_ITEMS.find((m) => m.id === id);
  const existing = cart.find((c) => c.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ ...item, qty: 1 });
  }
  updateCartUI();
};

window.removeFromCart = (id) => {
  cart = cart.filter((c) => c.id !== id);
  updateCartUI();
};

function updateCartUI() {
  if (cart.length === 0) {
    cartItemsEl.innerHTML = `<li class="empty-text">ยังไม่ได้เลือกเมนูอาหาร</li>`;
    totalPriceEl.textContent = "0 บาท";
    return;
  }

  let total = 0;
  cartItemsEl.innerHTML = cart
    .map((item) => {
      const subtotal = item.price * item.qty;
      total += subtotal;
      return `
      <li>
        <span>${item.name} x${item.qty}</span>
        <div>
          <strong>${subtotal} ฿</strong>
          <button type="button" style="border:none;background:none;color:red;cursor:pointer;margin-left:6px;" onclick="window.removeFromCart(${item.id})">✕</button>
        </div>
      </li>
    `;
    })
    .join("");

  totalPriceEl.textContent = `${total} บาท`;
}

if (orderForm) {
  orderForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      alert("กรุณาเลือกเมนูอาหารอย่างน้อย 1 รายการครับ");
      return;
    }

    const submitBtn = document.getElementById("submit-btn");
    submitBtn.disabled = true;
    submitBtn.textContent = "กำลังบันทึกคิว...";

    try {
      // สร้างเลขคิวอัตโนมัติ (เช่น Q001, Q002)
      const snapshot = await getDocs(ordersRef);
      const nextNum = snapshot.size + 1;
      const queueNo = `Q${String(nextNum).padStart(3, "0")}`;

      const customerName = document.getElementById("customerName").value.trim();
      const userId = document.getElementById("userId").value.trim();
      const pickupTime = document.getElementById("pickupTime").value;
      const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

      await addDoc(ordersRef, {
        queueNo,
        customerName,
        userId,
        pickupTime,
        items: cart,
        totalAmount,
        status: "preparing", // preparing | ready | completed
        createdAt: serverTimestamp()
      });

      // แสดงบัตรคิว
      document.getElementById("display-queue-no").textContent = queueNo;
      document.getElementById("display-customer-info").textContent =
        `คุณ ${customerName} (${userId}) • เวลารับ ${pickupTime} น.`;
      document.getElementById("ticket-modal").classList.remove("hidden");

      cart = [];
      updateCartUI();
      orderForm.reset();
    } catch (error) {
      console.error("Error adding order:", error);
      alert("เกิดข้อผิดพลาดในการเชื่อมต่อ Firebase กรุณาตรวจสอบ Config");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "ยืนยันการสั่งซื้อและรับบัตรคิว";
    }
  });
}

// ==========================================
// ส่วนที่ 2: กระดานเรียกคิว & หน้าจอมอนิเตอร์ร้านค้า (Real-time)
// ==========================================
const preparingListEl = document.getElementById("preparing-list");
const readyListEl = document.getElementById("ready-list");
const kitchenBodyEl = document.getElementById("kitchen-orders-body");

if (preparingListEl || kitchenBodyEl) {
  const q = query(ordersRef, orderBy("createdAt", "asc"));

  onSnapshot(q, (snapshot) => {
    const orders = [];
    snapshot.forEach((docSnap) => {
      orders.push({ docId: docSnap.id, ...docSnap.data() });
    });

    // อัปเดตหน้ากระดานเรียกคิว (queue-board.html)
    if (preparingListEl && readyListEl) {
      const preparing = orders.filter((o) => o.status === "preparing");
      const ready = orders.filter((o) => o.status === "ready");

      preparingListEl.innerHTML = preparing.length
        ? preparing.map((o) => `<div class="q-badge">${o.queueNo}</div>`).join("")
        : "<p>ไม่มีคิวที่กำลังปรุง</p>";

      readyListEl.innerHTML = ready.length
        ? ready.map((o) => `<div class="q-badge ready">${o.queueNo}</div>`).join("")
        : "<p>ยังไม่มีคิวที่พร้อมรับ</p>";
    }

    // อัปเดตหน้าตารางร้านค้า (kitchen.html)
    if (kitchenBodyEl) {
      kitchenBodyEl.innerHTML = orders
        .map((o) => {
          const itemsText = o.items.map((i) => `${i.name} (x${i.qty})`).join(", ");
          const statusLabel =
            o.status === "preparing"
              ? "⏳ กำลังปรุง"
              : o.status === "ready"
              ? "✅ พร้อมรับ"
              : "🏁 รับแล้ว";

          return `
          <tr>
            <td><strong>${o.queueNo}</strong></td>
            <td>${o.customerName}<br><small>${o.userId}</small></td>
            <td>${o.pickupTime} น.</td>
            <td>${itemsText}</td>
            <td>${o.totalAmount} ฿</td>
            <td>${statusLabel}</td>
            <td>
              ${
                o.status === "preparing"
                  ? `<button class="btn btn-primary btn-sm" onclick="window.updateOrderStatus('${o.docId}', 'ready')">เรียกคิวรับอาหาร</button>`
                  : o.status === "ready"
                  ? `<button class="btn btn-sm" style="background:#10b981;color:#fff;" onclick="window.updateOrderStatus('${o.docId}', 'completed')">ปิดงาน</button>`
                  : "-"
              }
              <button class="btn btn-sm" style="background:#ef4444;color:#fff;margin-left:4px;" onclick="window.deleteOrder('${o.docId}')">ลบ</button>
            </td>
          </tr>
        `;
        })
        .join("");
    }
  });
}

window.updateOrderStatus = async (docId, newStatus) => {
  await updateDoc(doc(db, "canteen_orders", docId), { status: newStatus });
};

window.deleteOrder = async (docId) => {
  if (confirm("ต้องการลบรายการคิวนี้ใช่หรือไม่?")) {
    await deleteDoc(doc(db, "canteen_orders", docId));
  }
};