(() => {
  const KEY = "bb-bath-cart";
  const ORDER = "bb-bath-order";
  const sizes = {
    s: { label: "1–1.5 坪", price: 68000 },
    m: { label: "1.5–2.5 坪", price: 92000 },
    l: { label: "2.5–3.5 坪", price: 128000 }
  };
  const grades = {
    standard: { label: "標準", price: 0 },
    select: { label: "精選", price: 18000 },
    custom: { label: "訂製", price: 36000 }
  };
  const addons = {
    glass: { label: "乾濕分離玻璃隔間", price: 16000 },
    access: { label: "無障礙扶手與止滑", price: 8500 },
    heater: { label: "浴室暖風機", price: 6800 },
    haul: { label: "舊衛浴拆除清運", price: 9000 }
  };
  const methods = { card: "信用卡", atm: "ATM 轉帳", linepay: "LINE Pay" };
  const invoices = { two: "二聯式發票", three: "三聯式發票", carrier: "載具" };

  const money = (n) => "NT$" + Math.round(n).toLocaleString("zh-TW");

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }
  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function priceOf(item) {
    const size = sizes[item.size] || sizes.s;
    const grade = grades[item.grade] || grades.standard;
    const qty = Math.min(3, Math.max(1, Number(item.qty) || 1));
    const extra = (item.addons || []).reduce((sum, id) => sum + (addons[id] ? addons[id].price : 0), 0);
    const unit = size.price + grade.price + extra;
    const total = unit * qty;
    const deposit = Math.round(total * 0.2);
    const due = item.pay === "full" ? total : deposit;
    const balance = total - due;
    return { size, grade, qty, extra, unit, total, deposit, due, balance };
  }

  function sampleItem() {
    return { size: "m", grade: "select", addons: ["glass", "haul"], pay: "deposit", qty: 1 };
  }

  function lineHtml(item) {
    const p = priceOf(item);
    const rows = [];
    rows.push(["坪數 " + p.size.label, money(p.size.price)]);
    rows.push(["材質 " + p.grade.label, p.grade.price ? money(p.grade.price) : "已含"]);
    (item.addons || []).forEach((id) => {
      if (addons[id]) rows.push([addons[id].label, money(addons[id].price)]);
    });
    if (p.qty > 1) rows.push(["數量", String(p.qty)]);
    rows.push(["估價合計", money(p.total)]);
    rows.push([item.pay === "full" ? "付款方式" : "付款方式", item.pay === "full" ? "一次付清" : "訂金 20%"]);
    rows.push(["本次應付", money(p.due)]);
    if (item.pay !== "full") rows.push(["尾款", money(p.balance)]);
    return "<dl class=\"lines\">" + rows.map((row) => "<div><dt>" + row[0] + "</dt><dd>" + row[1] + "</dd></div>").join("") + "</dl>";
  }

  function cartCount() {
    const cart = read(KEY, null);
    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      el.textContent = cart ? String(cart.qty || 1) : "0";
    });
  }

  function renderCart() {
    const body = document.querySelector("[data-cart-body]");
    const foot = document.querySelector("[data-cart-foot]");
    if (!body || !foot) return;
    const cart = read(KEY, null);
    if (!cart) {
      body.innerHTML = "<p class=\"empty-cart\">購物車是空的。請先在商品頁選擇方案，再加入購物車。</p>";
      foot.innerHTML = "<a class=\"button\" href=\"index.html\">回到商品頁</a>";
      return;
    }
    const p = priceOf(cart);
    const addonText = (cart.addons || []).map((id) => addons[id] && addons[id].label).filter(Boolean).join("、") || "無";
    body.innerHTML = "<article class=\"cart-item\"><img src=\"assets/img/bath-main.svg\" width=\"1200\" height=\"900\" alt=\"\"><div><h3>浴室翻新方案</h3><div class=\"cart-meta\"><div>坪數：" + p.size.label + "</div><div>材質：" + p.grade.label + "</div><div>加購：" + addonText + "</div><div>數量：" + p.qty + "</div><div>付款：" + (cart.pay === "full" ? "一次付清" : "訂金 20%") + "</div></div><button class=\"text-button\" type=\"button\" data-remove-cart>移除</button></div></article>";
    foot.innerHTML = "<div class=\"sum-row\"><span>估價合計</span><strong>" + money(p.total) + "</strong></div><div class=\"sum-row\"><span>本次應付</span><strong>" + money(p.due) + "</strong></div><a class=\"button\" href=\"checkout.html\">前往結帳</a>";
  }

  const drawer = document.getElementById("cart-drawer");
  function openCart() {
    renderCart();
    if (drawer && !drawer.open) drawer.showModal();
  }
  function closeCart() {
    if (drawer && drawer.open) drawer.close();
  }
  document.querySelectorAll("[data-open-cart]").forEach((btn) => btn.addEventListener("click", openCart));
  document.querySelectorAll("[data-close-cart]").forEach((btn) => btn.addEventListener("click", closeCart));
  if (drawer) {
    drawer.addEventListener("click", (event) => {
      if (event.target === drawer) closeCart();
    });
    drawer.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-remove-cart]");
      if (!btn) return;
      localStorage.removeItem(KEY);
      cartCount();
      renderCart();
    });
  }

  function selected(form) {
    const data = new FormData(form);
    return {
      size: data.get("size") || "s",
      grade: data.get("grade") || "standard",
      addons: data.getAll("addon"),
      pay: data.get("pay") || "deposit",
      qty: Math.min(3, Math.max(1, Number(data.get("qty")) || 1))
    };
  }

  const form = document.getElementById("product-form");
  if (form) {
    const paint = () => {
      const item = selected(form);
      const p = priceOf(item);
      const total = document.querySelector("[data-total]");
      if (total) total.textContent = money(p.total);
      const lines = document.querySelector("[data-estimate-lines]");
      if (lines) {
        const rows = [["坪數 " + p.size.label, money(p.size.price)], ["材質 " + p.grade.label, p.grade.price ? money(p.grade.price) : "已含"]];
        item.addons.forEach((id) => rows.push([addons[id].label, money(addons[id].price)]));
        if (p.qty > 1) rows.push(["數量 × " + p.qty, money(p.total)]);
        rows.push(["估價合計", money(p.total)]);
        lines.innerHTML = rows.map((row) => "<div><dt>" + row[0] + "</dt><dd>" + row[1] + "</dd></div>").join("");
      }
      const dueLabel = document.querySelector("[data-due-label]");
      const due = document.querySelector("[data-due]");
      const balance = document.querySelector("[data-balance]");
      if (dueLabel) dueLabel.textContent = item.pay === "full" ? "本次應付全額" : "本次應付訂金";
      if (due) due.textContent = money(p.due);
      if (balance) {
        balance.textContent = item.pay === "full"
          ? "一次付清後沒有尾款。正式金額仍以現場丈量後的報價為準。"
          : "尾款 " + money(p.balance) + "，現場丈量並確認報價後再收取。";
      }
    };
    form.addEventListener("change", paint);
    form.addEventListener("input", paint);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      write(KEY, selected(form));
      cartCount();
      openCart();
    });
    paint();

    document.querySelectorAll(".thumbs button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const main = document.getElementById("gallery-main");
        const caption = document.getElementById("gallery-caption");
        main.src = btn.dataset.src;
        main.alt = btn.dataset.alt;
        caption.textContent = btn.dataset.caption;
        document.querySelectorAll(".thumbs button").forEach((other) => other.removeAttribute("aria-current"));
        btn.setAttribute("aria-current", "true");
      });
    });
  }

  function ensureCart() {
    let cart = read(KEY, null);
    if (!cart) {
      cart = sampleItem();
      write(KEY, cart);
    }
    return cart;
  }

  const checkoutForm = document.getElementById("checkout-form");
  if (checkoutForm) {
    const cart = ensureCart();
    const summary = document.querySelector("[data-checkout-summary]");
    if (summary) summary.innerHTML = "<p><strong>浴室翻新方案</strong></p>" + lineHtml(cart);
    cartCount();

    const syncInvoice = () => {
      const value = (checkoutForm.querySelector("input[name=invoice]:checked") || {}).value;
      const three = document.querySelector("[data-invoice-three]");
      const carrier = document.querySelector("[data-invoice-carrier]");
      if (three) three.hidden = value !== "three";
      if (carrier) carrier.hidden = value !== "carrier";
    };
    checkoutForm.addEventListener("change", syncInvoice);
    syncInvoice();

    const setError = (input, message) => {
      const field = input.closest(".field");
      let err = field.querySelector(".error");
      if (message) {
        input.setAttribute("aria-invalid", "true");
        if (!err) {
          err = document.createElement("p");
          err.className = "error";
          err.id = input.id + "-error";
          field.appendChild(err);
        }
        err.textContent = message;
        input.setAttribute("aria-describedby", err.id);
      } else {
        input.removeAttribute("aria-invalid");
        input.removeAttribute("aria-describedby");
        if (err) err.remove();
      }
    };

    checkoutForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const required = ["name", "phone", "email", "city", "district", "zip", "street"];
      let first = null;
      required.forEach((name) => {
        const input = checkoutForm.elements[name];
        const empty = !String(input.value || "").trim();
        setError(input, empty ? "請填寫這一欄。" : "");
        if (empty && !first) first = input;
      });
      const email = checkoutForm.elements.email;
      if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
        setError(email, "請填寫有效的電子郵件。");
        if (!first) first = email;
      }
      const invoice = checkoutForm.querySelector("input[name=invoice]:checked").value;
      if (invoice === "three") {
        ["taxid", "company"].forEach((name) => {
          const input = checkoutForm.elements[name];
          const empty = !String(input.value || "").trim();
          setError(input, empty ? "請填寫這一欄。" : "");
          if (empty && !first) first = input;
        });
      }
      if (invoice === "carrier") {
        const input = checkoutForm.elements.carrier;
        const empty = !String(input.value || "").trim();
        setError(input, empty ? "請填寫載具號碼。" : "");
        if (empty && !first) first = input;
      }
      if (first) {
        first.focus();
        return;
      }
      const order = {
        cart: read(KEY, sampleItem()),
        name: checkoutForm.elements.name.value.trim(),
        phone: checkoutForm.elements.phone.value.trim(),
        email: checkoutForm.elements.email.value.trim(),
        city: checkoutForm.elements.city.value,
        district: checkoutForm.elements.district.value.trim(),
        zip: checkoutForm.elements.zip.value.trim(),
        street: checkoutForm.elements.street.value.trim(),
        invoice,
        taxid: checkoutForm.elements.taxid.value.trim(),
        company: checkoutForm.elements.company.value.trim(),
        carrier: checkoutForm.elements.carrier.value.trim(),
        method: checkoutForm.querySelector("input[name=method]:checked").value,
        note: checkoutForm.elements.note.value.trim(),
        number: "BB-DEMO-2048"
      };
      write(ORDER, order);
      localStorage.removeItem(KEY);
      location.href = "order-received.html";
    });
  }

  const receivedMeta = document.querySelector("[data-received-meta]");
  if (receivedMeta) {
    let order = read(ORDER, null);
    if (!order) {
      order = {
        cart: sampleItem(),
        name: "示範聯絡人",
        phone: "0900-000-000",
        email: "demo@example.com",
        city: "台北市",
        district: "大安區",
        zip: "106",
        street: "示範路 0 號",
        invoice: "two",
        method: "card",
        note: "",
        number: "BB-DEMO-2048"
      };
    }
    const invoiceText = invoices[order.invoice] || invoices.two;
    let invoiceDetail = invoiceText;
    if (order.invoice === "three") invoiceDetail += "｜" + (order.company || "示範公司") + "｜" + (order.taxid || "00000000");
    if (order.invoice === "carrier") invoiceDetail += "｜" + (order.carrier || "/DEMO000");
    const rows = [
      ["訂單編號", order.number || "BB-DEMO-2048"],
      ["聯絡人", order.name],
      ["手機", order.phone],
      ["電子郵件", order.email],
      ["施工地址", [order.zip, order.city, order.district, order.street].filter(Boolean).join(" ")],
      ["發票", invoiceDetail],
      ["付款方式", methods[order.method] || methods.card]
    ];
    if (order.note) rows.push(["備註", order.note]);
    receivedMeta.innerHTML = rows.map((row) => "<div><dt>" + row[0] + "</dt><dd>" + row[1] + "</dd></div>").join("");
    const summary = document.querySelector("[data-received-summary]");
    if (summary) summary.innerHTML = lineHtml(order.cart || sampleItem());
    cartCount();
  }

  cartCount();
  const params = new URLSearchParams(location.search);
  if (params.get("cart") === "open") {
    if (!read(KEY, null)) write(KEY, sampleItem());
    cartCount();
    openCart();
  }
})();
