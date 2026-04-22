const STORAGE_KEYS = {
  users: "users",
  motorcycles: "motos",
  currentUser: "currentUser",
  theme: "theme",
  passwordResets: "passwordResets"
};

const DEMO_USERS = [
  {
    name: "System Admin",
    email: "admin@motorsys.app",
    password: "admin123",
    role: "admin",
    joinedOn: "2026-01-08"
  },
  {
    name: "Demo Rider",
    email: "rider@motorsys.app",
    password: "rider123",
    role: "user",
    joinedOn: "2026-02-14"
  }
];

const DEMO_MOTORCYCLES = [
  {
    id: 1,
    plate: "RAA 123 A",
    model: "TVS HLX 125",
    owner: "Jean Claude",
    status: "pending",
    createdBy: "System Admin",
    createdAt: "2026-04-20T09:15:00.000Z"
  },
  {
    id: 2,
    plate: "RAB 456 B",
    model: "Boxer BM 150",
    owner: "Aline Uwase",
    status: "verified",
    createdBy: "Demo Rider",
    createdAt: "2026-04-20T10:00:00.000Z"
  },
  {
    id: 3,
    plate: "RAC 789 C",
    model: "Honda Ace CB125",
    owner: "Eric Mugisha",
    status: "paid",
    createdBy: "System Admin",
    createdAt: "2026-04-20T11:30:00.000Z",
    payment: {
      method: "cash",
      reference: "CASH-2026-0420",
      date: "2026-04-20"
    }
  }
];

const PASSWORD_RESET_TTL_MS = 10 * 60 * 1000;
let pendingPaymentIndex = null;

function readStorage(key, fallbackValue) {
  try {
    const storedValue = localStorage.getItem(key);
    return storedValue ? JSON.parse(storedValue) : fallbackValue;
  } catch (error) {
    localStorage.removeItem(key);
    return fallbackValue;
  }
}

function getUsers() {
  return readStorage(STORAGE_KEYS.users, []);
}

function getMotorcycles() {
  return readStorage(STORAGE_KEYS.motorcycles, []);
}

function getCurrentUser() {
  return readStorage(STORAGE_KEYS.currentUser, null);
}

function saveUsers(users) {
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
}

function saveMotorcycles(motorcycles) {
  localStorage.setItem(STORAGE_KEYS.motorcycles, JSON.stringify(motorcycles));
}

function getPasswordResets() {
  return readStorage(STORAGE_KEYS.passwordResets, {});
}

function savePasswordResets(passwordResets) {
  localStorage.setItem(STORAGE_KEYS.passwordResets, JSON.stringify(passwordResets));
}

function getPreferredTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
  if (savedTheme === "light" || savedTheme === "dark") {
    return savedTheme;
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(STORAGE_KEYS.theme, theme);

  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    const nextLabel = theme === "dark" ? "Light Mode" : "Dark Mode";
    button.textContent = nextLabel;
    button.setAttribute("aria-label", `Switch to ${nextLabel.toLowerCase()}`);
  });
}

function initTheme() {
  applyTheme(getPreferredTheme());

  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const currentTheme = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(currentTheme === "dark" ? "light" : "dark");
    });
  });
}

function migrateUsers(users) {
  return users.map((user) => ({
    name: user.name || "Unnamed User",
    email: (user.email || "").toLowerCase(),
    password: user.password || "password123",
    role: user.role === "admin" ? "admin" : "user",
    joinedOn: user.joinedOn || new Date().toISOString().slice(0, 10)
  }));
}

function migrateMotorcycles(motorcycles) {
  return motorcycles.map((motorcycle, index) => ({
    id: motorcycle.id || Date.now() + index,
    plate: normalisePlate(motorcycle.plate || `UNREGISTERED ${index + 1}`),
    model: motorcycle.model || "Model not provided",
    owner: motorcycle.owner || "Owner not provided",
    status: ["pending", "verified", "paid"].includes(motorcycle.status) ? motorcycle.status : "pending",
    createdBy: motorcycle.createdBy || "Legacy record",
    createdAt: motorcycle.createdAt || new Date().toISOString(),
    payment: motorcycle.payment || null
  }));
}

function seedData() {
  if (!localStorage.getItem(STORAGE_KEYS.users)) {
    saveUsers(DEMO_USERS);
  } else {
    const users = migrateUsers(getUsers());

    // Keep demo credentials available for predictable local testing.
    DEMO_USERS.forEach((demoUser) => {
      const existingIndex = users.findIndex(
        (entry) => entry.email.toLowerCase() === demoUser.email.toLowerCase()
      );

      if (existingIndex === -1) {
        users.push({ ...demoUser });
        return;
      }

      users[existingIndex] = {
        ...users[existingIndex],
        password: demoUser.password,
        role: demoUser.role,
        name: demoUser.name,
        joinedOn: users[existingIndex].joinedOn || demoUser.joinedOn
      };
    });

    saveUsers(users);
  }

  if (!localStorage.getItem(STORAGE_KEYS.motorcycles)) {
    saveMotorcycles(DEMO_MOTORCYCLES);
  } else {
    saveMotorcycles(migrateMotorcycles(getMotorcycles()));
  }

  const currentUser = getCurrentUser();
  if (currentUser) {
    setCurrentUser(currentUser);
  }
}

function ensureAlertRoot() {
  let root = document.getElementById("alertRoot");
  if (!root) {
    root = document.createElement("div");
    root.id = "alertRoot";
    root.className = "alert-root";
    document.body.appendChild(root);
  }
  return root;
}

function showMessage(message, type = "info") {
  const alertRoot = ensureAlertRoot();
  const alert = document.createElement("div");
  alert.className = `alert alert-${type}`;
  alert.textContent = message;
  alertRoot.appendChild(alert);

  setTimeout(() => {
    alert.classList.add("fade-out");
    setTimeout(() => alert.remove(), 300);
  }, 2800);
}

function setCurrentUser(user) {
  localStorage.setItem(STORAGE_KEYS.currentUser, JSON.stringify({
    name: user.name || "Unnamed User",
    email: (user.email || "").toLowerCase(),
    password: user.password || "",
    role: user.role === "admin" ? "admin" : "user",
    joinedOn: user.joinedOn || new Date().toISOString().slice(0, 10)
  }));
}

function normalisePlate(plate) {
  return plate.trim().replace(/\s+/g, " ").toUpperCase();
}

function formatRole(role) {
  return role === "admin" ? "Administrator" : "User";
}

function formatStatus(status) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatPaymentMethod(method) {
  const methods = {
    cash: "Cash",
    "mobile-money": "Mobile Money",
    "bank-transfer": "Bank Transfer",
    card: "Card"
  };

  return methods[method] || "Unknown";
}

function generateVerificationCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) {
    return;
  }
  modal.hidden = false;
  document.body.classList.add("modal-open");
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (!modal) {
    return;
  }
  modal.hidden = true;
  document.body.classList.remove("modal-open");

  if (id === "paymentModal") {
    pendingPaymentIndex = null;
    const paymentForm = document.getElementById("paymentForm");
    if (paymentForm) {
      paymentForm.reset();
    }
  }
}

function initModals() {
  document.querySelectorAll("[data-modal-open]").forEach((button) => {
    button.addEventListener("click", () => openModal(button.dataset.modalOpen));
  });

  document.querySelectorAll("[data-modal-close]").forEach((button) => {
    button.addEventListener("click", () => closeModal(button.dataset.modalClose));
  });

  document.querySelectorAll(".ui-modal").forEach((modal) => {
    modal.addEventListener("click", (event) => {
      if (event.target.classList.contains("ui-modal")) {
        closeModal(modal.id);
      }
    });
  });
}

function openPaymentModal(index) {
  const motorcycles = getMotorcycles();
  const record = motorcycles[index];
  if (!record) {
    return;
  }

  const target = document.getElementById("paymentTarget");
  const method = document.getElementById("paymentMethod");
  const reference = document.getElementById("paymentReference");
  const paymentDate = document.getElementById("paymentDate");

  if (!target || !method || !reference || !paymentDate) {
    return;
  }

  pendingPaymentIndex = index;
  target.textContent = `Selected record: ${record.plate} (${record.owner})`;
  method.value = record.payment?.method || "";
  reference.value = record.payment?.reference || "";
  paymentDate.value = record.payment?.date || new Date().toISOString().slice(0, 10);
  openModal("paymentModal");
}

function setFieldError(input, message) {
  const field = input.closest(".field");
  if (!field) {
    return;
  }

  field.classList.add("has-error");
  let hint = field.querySelector(".field-error");
  if (!hint) {
    hint = document.createElement("small");
    hint.className = "field-error";
    field.appendChild(hint);
  }

  hint.textContent = message;
}

function clearFieldError(input) {
  const field = input.closest(".field");
  if (!field) {
    return;
  }

  field.classList.remove("has-error");
  const hint = field.querySelector(".field-error");
  if (hint) {
    hint.textContent = "";
  }
}

function validateRequired(input, label) {
  const value = input.value.trim();
  if (!value) {
    setFieldError(input, `${label} is required.`);
    return false;
  }

  clearFieldError(input);
  return true;
}

function validateEmail(input) {
  if (!validateRequired(input, "Email")) {
    return false;
  }

  const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
  if (!isValid) {
    setFieldError(input, "Enter a valid email address.");
    return false;
  }

  clearFieldError(input);
  return true;
}

function validatePassword(input, min = 6) {
  if (!validateRequired(input, "Password")) {
    return false;
  }

  if (input.value.trim().length < min) {
    setFieldError(input, `Password must be at least ${min} characters.`);
    return false;
  }

  clearFieldError(input);
  return true;
}

function initPasswordToggles() {
  document.querySelectorAll("[data-toggle-password]").forEach((button) => {
    button.addEventListener("click", () => {
      const target = document.querySelector(button.getAttribute("data-toggle-password"));
      if (!target) {
        return;
      }

      const nextType = target.type === "password" ? "text" : "password";
      target.type = nextType;
      button.textContent = nextType === "password" ? "Show" : "Hide";
      button.setAttribute("aria-label", `${nextType === "password" ? "Show" : "Hide"} password`);
    });
  });
}

function withLoading(button, callback) {
  if (!button) {
    callback();
    return;
  }

  const label = button.textContent;
  button.disabled = true;
  button.innerHTML = '<span class="loader-inline" aria-hidden="true"></span> Processing...';

  setTimeout(() => {
    callback();
    button.disabled = false;
    button.textContent = label;
  }, 450);
}

function initLoginPage() {
  const form = document.getElementById("loginForm");
  if (!form) {
    return;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");

    const emailOkay = validateEmail(emailInput);
    const passOkay = validatePassword(passwordInput);
    if (!emailOkay || !passOkay) {
      return;
    }

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value.trim();
    const users = getUsers();

    const user = users.find((entry) => entry.email.toLowerCase() === email && entry.password === password);

    if (!user) {
      showMessage("Invalid email or password.", "error");
      return;
    }

    const submitBtn = form.querySelector("button[type='submit']");
    withLoading(submitBtn, () => {
      setCurrentUser(user);
      window.location.href = "dashboard.html";
    });
  });
}

function initForgotPasswordPage() {
  const forgotPasswordForm = document.getElementById("forgotPasswordForm");
  const resetPasswordForm = document.getElementById("resetPasswordForm");
  const verificationNotice = document.getElementById("verificationNotice");

  if (!forgotPasswordForm || !resetPasswordForm) {
    return;
  }

  forgotPasswordForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const recoveryEmailInput = document.getElementById("recoveryEmail");
    if (!validateEmail(recoveryEmailInput)) {
      return;
    }

    const recoveryEmail = recoveryEmailInput.value.trim().toLowerCase();
    const users = getUsers();
    const user = users.find((entry) => entry.email.toLowerCase() === recoveryEmail);

    if (!user) {
      showMessage("No account was found with that email address.", "error");
      return;
    }

    const verificationCode = generateVerificationCode();
    const passwordResets = getPasswordResets();

    passwordResets[recoveryEmail] = {
      code: verificationCode,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS).toISOString()
    };

    savePasswordResets(passwordResets);

    verificationNotice.hidden = false;
    verificationNotice.innerHTML = `
      <strong>Verification code sent.</strong>
      <span>This static frontend simulates delivery. Use code <b>${verificationCode}</b> for ${recoveryEmail}. The code expires in 10 minutes.</span>
    `;

    showMessage(`Verification code generated for ${recoveryEmail}.`, "success");
  });

  resetPasswordForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const recoveryEmailInput = document.getElementById("recoveryEmail");
    const codeInput = document.getElementById("verificationCode");
    const newPasswordInput = document.getElementById("newPassword");

    const emailOkay = validateEmail(recoveryEmailInput);
    const codeOkay = validateRequired(codeInput, "Verification code");
    const passOkay = validatePassword(newPasswordInput);

    if (!emailOkay || !codeOkay || !passOkay) {
      return;
    }

    const recoveryEmail = recoveryEmailInput.value.trim().toLowerCase();
    const enteredCode = codeInput.value.trim();
    const users = getUsers();
    const userIndex = users.findIndex((entry) => entry.email.toLowerCase() === recoveryEmail);

    if (userIndex === -1) {
      showMessage("Enter a valid account email first.", "error");
      return;
    }

    const passwordResets = getPasswordResets();
    const storedReset = passwordResets[recoveryEmail];

    if (!storedReset || storedReset.code !== enteredCode) {
      showMessage("Invalid verification code.", "error");
      return;
    }

    if (new Date(storedReset.expiresAt).getTime() < Date.now()) {
      delete passwordResets[recoveryEmail];
      savePasswordResets(passwordResets);
      showMessage("That verification code has expired. Please request a new one.", "error");
      return;
    }

    users[userIndex].password = newPasswordInput.value.trim();
    saveUsers(users);

    delete passwordResets[recoveryEmail];
    savePasswordResets(passwordResets);

    resetPasswordForm.reset();
    verificationNotice.hidden = false;
    verificationNotice.innerHTML = `
      <strong>Password updated.</strong>
      <span>Your password was reset successfully. You can now log in with the new password.</span>
    `;

    showMessage("Password reset successful.", "success");
  });
}

function initRegisterPage() {
  const form = document.getElementById("registerForm");
  if (!form) {
    return;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const nameInput = document.getElementById("name");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const dobInput = document.getElementById("dob");
    const roleInput = document.getElementById("role");

    const nameOkay = validateRequired(nameInput, "Full name");
    const emailOkay = validateEmail(emailInput);
    const passwordOkay = validatePassword(passwordInput);
    const dobOkay = validateRequired(dobInput, "Date of birth");
    const roleOkay = validateRequired(roleInput, "Role");

    if (!nameOkay || !emailOkay || !passwordOkay || !dobOkay || !roleOkay) {
      return;
    }

    const email = emailInput.value.trim().toLowerCase();
    const users = getUsers();
    const exists = users.some((user) => user.email.toLowerCase() === email);

    if (exists) {
      showMessage("An account with that email already exists.", "error");
      return;
    }

    users.push({
      name: nameInput.value.trim(),
      email,
      password: passwordInput.value.trim(),
      role: roleInput.value,
      dob: dobInput.value,
      joinedOn: new Date().toISOString().slice(0, 10)
    });

    saveUsers(users);
    showMessage("Registration successful. You can now log in.", "success");
    window.location.href = "login.html";
  });
}

function updateDashboardHeader(user) {
  const username = document.getElementById("username");
  const roleText = document.getElementById("roleText");
  const userBadge = document.getElementById("userBadge");

  if (username) {
    username.textContent = user.name;
  }

  if (roleText) {
    roleText.textContent = formatRole(user.role);
  }

  if (userBadge) {
    userBadge.textContent = user.name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }
}

function updateStats(motorcycles) {
  const totals = {
    total: motorcycles.length,
    pending: motorcycles.filter((moto) => moto.status === "pending").length,
    verified: motorcycles.filter((moto) => moto.status === "verified").length,
    paid: motorcycles.filter((moto) => moto.status === "paid").length
  };

  ["total", "pending", "verified", "paid"].forEach((key) => {
    const element = document.getElementById(key);
    if (element) {
      element.textContent = totals[key];
    }
  });
}

function getFilteredMotorcycles(motorcycles) {
  const search = document.getElementById("search");
  const statusFilter = document.getElementById("statusFilter");
  const query = search ? search.value.trim().toLowerCase() : "";
  const status = statusFilter ? statusFilter.value : "all";

  return motorcycles.filter((moto) => {
    const matchesStatus = status === "all" ? true : moto.status === status;
    const matchesQuery = query
      ? [moto.plate, moto.owner, moto.model].some((value) => value.toLowerCase().includes(query))
      : true;

    return matchesStatus && matchesQuery;
  });
}

function createActionButton(motorcycle, index, currentUser) {
  if (motorcycle.status === "pending") {
    if (currentUser.role !== "admin") {
      return `
        <button class="action-btn verify" type="button" disabled>Awaiting admin review</button>
        <button class="action-btn delete" type="button" onclick="deleteMotorcycle(${index})">Delete record</button>
      `;
    }

    return `
      <button class="action-btn verify" type="button" onclick="verifyMotorcycle(${index})">Verify record</button>
      <button class="action-btn delete" type="button" onclick="deleteMotorcycle(${index})">Delete record</button>
    `;
  }

  if (motorcycle.status === "verified") {
    return `
      <button class="action-btn pay" type="button" onclick="openPaymentModal(${index})">Record payment</button>
      <button class="action-btn delete" type="button" onclick="deleteMotorcycle(${index})">Delete record</button>
    `;
  }

  return `
    <button class="action-btn pay" type="button" disabled>Payment completed</button>
    <button class="action-btn delete" type="button" onclick="deleteMotorcycle(${index})">Delete record</button>
  `;
}

function renderMotorcycles() {
  const list = document.getElementById("list");
  if (!list) {
    return;
  }

  const currentUser = getCurrentUser();
  const motorcycles = getMotorcycles();
  const filteredMotorcycles = getFilteredMotorcycles(motorcycles);

  updateStats(motorcycles);
  list.innerHTML = "";

  if (filteredMotorcycles.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <h3>No motorcycles found</h3>
        <p>Try a different search term or add a new motorcycle record.</p>
      </div>
    `;
    return;
  }

  filteredMotorcycles.forEach((motorcycle) => {
    const originalIndex = motorcycles.findIndex((entry) => entry.id === motorcycle.id);
    const card = document.createElement("article");
    card.className = "record-card";
    const paymentInfo = motorcycle.payment
      ? `<span><strong>Payment:</strong> ${formatPaymentMethod(motorcycle.payment.method)} (${motorcycle.payment.reference}) on ${motorcycle.payment.date}</span>`
      : "";

    card.innerHTML = `
      <div class="record-top">
        <div>
          <h3>${motorcycle.plate}</h3>
          <p>${motorcycle.model}</p>
        </div>
        <span class="badge ${motorcycle.status}">${formatStatus(motorcycle.status)}</span>
      </div>

      <div class="record-meta">
        <span><strong>Owner:</strong> ${motorcycle.owner}</span>
        <span><strong>Created by:</strong> ${motorcycle.createdBy}</span>
        <span><strong>Added:</strong> ${new Date(motorcycle.createdAt).toLocaleDateString()}</span>
        ${paymentInfo}
      </div>

      <div class="record-actions">
        ${createActionButton(motorcycle, originalIndex, currentUser)}
      </div>
    `;

    list.appendChild(card);
  });
}

function initDashboardPage() {
  const dashboard = document.getElementById("motorcycleForm");
  if (!dashboard) {
    return;
  }

  const currentUser = getCurrentUser();
  if (!currentUser) {
    window.location.href = "login.html";
    return;
  }

  updateDashboardHeader(currentUser);

  const form = document.getElementById("motorcycleForm");
  const logoutBtn = document.getElementById("logoutBtn");
  const search = document.getElementById("search");
  const statusFilter = document.getElementById("statusFilter");
  const paymentForm = document.getElementById("paymentForm");
  const paymentLookupForm = document.getElementById("paymentLookupForm");
  const paymentLookupPlate = document.getElementById("paymentLookupPlate");
  const paymentLookupNotice = document.getElementById("paymentLookupNotice");
  const continuePaymentBtn = document.getElementById("continuePaymentBtn");

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const plateInput = document.getElementById("plate");
    const modelInput = document.getElementById("model");
    const ownerInput = document.getElementById("owner");

    const plateOkay = validateRequired(plateInput, "Plate number");
    const modelOkay = validateRequired(modelInput, "Motorcycle model");
    const ownerOkay = validateRequired(ownerInput, "Owner name");

    if (!plateOkay || !modelOkay || !ownerOkay) {
      return;
    }

    const plate = normalisePlate(plateInput.value);
    const model = modelInput.value.trim();
    const owner = ownerInput.value.trim();

    const motorcycles = getMotorcycles();
    const exists = motorcycles.some((motorcycle) => motorcycle.plate === plate);

    if (exists) {
      setFieldError(plateInput, "That plate number is already registered.");
      return;
    }

    motorcycles.unshift({
      id: Date.now(),
      plate,
      model,
      owner,
      status: "pending",
      createdBy: currentUser.name,
      createdAt: new Date().toISOString()
    });

    saveMotorcycles(motorcycles);
    form.reset();
    renderMotorcycles();
    showMessage("Motorcycle added successfully.", "success");
  });

  logoutBtn.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEYS.currentUser);
    window.location.href = "login.html";
  });

  search.addEventListener("input", renderMotorcycles);
  statusFilter.addEventListener("change", renderMotorcycles);

  if (paymentLookupForm && paymentLookupPlate && paymentLookupNotice && continuePaymentBtn) {
    paymentLookupForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const lookupPlate = normalisePlate(paymentLookupPlate.value || "");
      if (!lookupPlate) {
        paymentLookupNotice.hidden = false;
        paymentLookupNotice.innerHTML = "<strong>Plate is required.</strong> Enter a plate number to continue.";
        continuePaymentBtn.hidden = true;
        pendingPaymentIndex = null;
        return;
      }

      const motorcycles = getMotorcycles();
      const foundIndex = motorcycles.findIndex((entry) => entry.plate === lookupPlate);

      if (foundIndex === -1) {
        paymentLookupNotice.hidden = false;
        paymentLookupNotice.innerHTML = `<strong>No record found.</strong> Plate <b>${lookupPlate}</b> does not exist.`;
        continuePaymentBtn.hidden = true;
        pendingPaymentIndex = null;
        return;
      }

      const record = motorcycles[foundIndex];
      if (record.status !== "verified") {
        const stateText = formatStatus(record.status);
        paymentLookupNotice.hidden = false;
        paymentLookupNotice.innerHTML = `<strong>Record found but not payable.</strong> Plate <b>${lookupPlate}</b> is currently <b>${stateText}</b>.`;
        continuePaymentBtn.hidden = true;
        pendingPaymentIndex = null;
        return;
      }

      pendingPaymentIndex = foundIndex;
      paymentLookupNotice.hidden = false;
      paymentLookupNotice.innerHTML = `<strong>Record ready for payment.</strong> Plate <b>${record.plate}</b> for <b>${record.owner}</b> is verified. You can continue to payment.`;
      continuePaymentBtn.hidden = false;
      showMessage(`Verified record found for ${record.plate}.`, "success");
    });

    continuePaymentBtn.addEventListener("click", () => {
      if (pendingPaymentIndex === null) {
        paymentLookupNotice.hidden = false;
        paymentLookupNotice.innerHTML = "<strong>Search first.</strong> Find a verified plate before continuing to payment.";
        continuePaymentBtn.hidden = true;
        return;
      }

      openPaymentModal(pendingPaymentIndex);
    });
  }

  if (paymentForm) {
    paymentForm.addEventListener("submit", (event) => {
      event.preventDefault();

      if (pendingPaymentIndex === null) {
        showMessage("No record selected for payment.", "error");
        return;
      }

      const methodInput = document.getElementById("paymentMethod");
      const referenceInput = document.getElementById("paymentReference");
      const dateInput = document.getElementById("paymentDate");

      const checks = [
        validateRequired(methodInput, "Payment method"),
        validateRequired(referenceInput, "Reference"),
        validateRequired(dateInput, "Payment date")
      ];

      if (checks.includes(false)) {
        return;
      }

      const motorcycles = getMotorcycles();
      const selected = motorcycles[pendingPaymentIndex];
      if (!selected) {
        showMessage("Payment target not found.", "error");
        return;
      }

      selected.status = "paid";
      selected.payment = {
        method: methodInput.value,
        reference: referenceInput.value.trim(),
        date: dateInput.value
      };

      saveMotorcycles(motorcycles);
      pendingPaymentIndex = null;
      paymentForm.reset();
      closeModal("paymentModal");
      if (paymentLookupNotice && continuePaymentBtn && paymentLookupPlate) {
        paymentLookupNotice.hidden = true;
        paymentLookupNotice.textContent = "";
        continuePaymentBtn.hidden = true;
        paymentLookupPlate.value = "";
      }
      renderMotorcycles();
      showMessage(`Payment recorded for ${selected.plate}.`, "success");
    });
  }

  renderMotorcycles();
}

function getUserFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const email = (params.get("email") || "").toLowerCase();
  if (!email) {
    return null;
  }

  return getUsers().find((entry) => entry.email.toLowerCase() === email) || null;
}

function renderUsersTable(filteredUsers) {
  const tbody = document.getElementById("usersTableBody");
  if (!tbody) {
    return;
  }

  tbody.innerHTML = "";

  if (filteredUsers.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5">No users found.</td></tr>';
    return;
  }

  filteredUsers.forEach((user) => {
    const row = document.createElement("tr");
    const joinedOn = user.joinedOn || "-";
    row.innerHTML = `
      <td>${user.name}</td>
      <td>${user.email}</td>
      <td>${formatRole(user.role)}</td>
      <td>${joinedOn}</td>
      <td>
        <a class="btn btn-sm btn-secondary" href="user-details.html?email=${encodeURIComponent(user.email)}">Details</a>
      </td>
    `;

    tbody.appendChild(row);
  });
}

function initUsersPage() {
  const table = document.getElementById("usersTable");
  if (!table) {
    return;
  }

  const currentUser = getCurrentUser();
  if (!currentUser) {
    window.location.href = "login.html";
    return;
  }

  const searchInput = document.getElementById("userSearch");
  const roleFilter = document.getElementById("userRoleFilter");
  const createForm = document.getElementById("createUserForm");

  function refreshUsers() {
    const users = getUsers();
    const query = searchInput.value.trim().toLowerCase();
    const role = roleFilter.value;

    const filtered = users.filter((user) => {
      const matchesQuery = !query || [user.name, user.email].some((text) => text.toLowerCase().includes(query));
      const matchesRole = role === "all" || user.role === role;
      return matchesQuery && matchesRole;
    });

    renderUsersTable(filtered);
  }

  createForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const nameInput = document.getElementById("newUserName");
    const emailInput = document.getElementById("newUserEmail");
    const passwordInput = document.getElementById("newUserPassword");
    const roleInput = document.getElementById("newUserRole");
    const joinedOnInput = document.getElementById("newUserJoinedOn");

    const checks = [
      validateRequired(nameInput, "Full name"),
      validateEmail(emailInput),
      validatePassword(passwordInput),
      validateRequired(roleInput, "Role"),
      validateRequired(joinedOnInput, "Joined on")
    ];

    if (checks.includes(false)) {
      return;
    }

    const users = getUsers();
    const email = emailInput.value.trim().toLowerCase();
    const exists = users.some((entry) => entry.email.toLowerCase() === email);

    if (exists) {
      setFieldError(emailInput, "A user with this email already exists.");
      return;
    }

    users.push({
      name: nameInput.value.trim(),
      email,
      password: passwordInput.value.trim(),
      role: roleInput.value,
      joinedOn: joinedOnInput.value
    });

    saveUsers(users);
    createForm.reset();
    closeModal("createUserModal");
    refreshUsers();
    showMessage("User created successfully.", "success");
  });

  searchInput.addEventListener("input", refreshUsers);
  roleFilter.addEventListener("change", refreshUsers);

  refreshUsers();
}

function initUserDetailsPage() {
  const form = document.getElementById("updateUserForm");
  if (!form) {
    return;
  }

  const currentUser = getCurrentUser();
  if (!currentUser) {
    window.location.href = "login.html";
    return;
  }

  const user = getUserFromQuery();
  const detailsPanel = document.getElementById("userDetailsPanel");

  if (!user) {
    detailsPanel.innerHTML = "<p>User not found.</p>";
    form.hidden = true;
    return;
  }

  detailsPanel.innerHTML = `
    <p><strong>Name:</strong> ${user.name}</p>
    <p><strong>Email:</strong> ${user.email}</p>
    <p><strong>Role:</strong> ${formatRole(user.role)}</p>
    <p><strong>Joined on:</strong> ${user.joinedOn || "-"}</p>
  `;

  const nameInput = document.getElementById("detailsName");
  const roleInput = document.getElementById("detailsRole");
  const joinedOnInput = document.getElementById("detailsJoinedOn");

  nameInput.value = user.name;
  roleInput.value = user.role;
  joinedOnInput.value = user.joinedOn || "";

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const checks = [
      validateRequired(nameInput, "Full name"),
      validateRequired(roleInput, "Role"),
      validateRequired(joinedOnInput, "Joined on")
    ];

    if (checks.includes(false)) {
      return;
    }

    const users = getUsers();
    const index = users.findIndex((entry) => entry.email.toLowerCase() === user.email.toLowerCase());
    if (index === -1) {
      showMessage("User record was not found.", "error");
      return;
    }

    users[index] = {
      ...users[index],
      name: nameInput.value.trim(),
      role: roleInput.value,
      joinedOn: joinedOnInput.value
    };

    saveUsers(users);
    showMessage("User updated successfully.", "success");
    window.location.href = `user-details.html?email=${encodeURIComponent(user.email)}`;
  });
}

function verifyMotorcycle(index) {
  const currentUser = getCurrentUser();
  if (!currentUser || currentUser.role !== "admin") {
    showMessage("Only admins can verify a motorcycle.", "error");
    return;
  }

  const motorcycles = getMotorcycles();
  if (!motorcycles[index]) {
    return;
  }

  motorcycles[index].status = "verified";
  saveMotorcycles(motorcycles);
  renderMotorcycles();
  showMessage("Motorcycle verified successfully.", "success");
}

function markAsPaid(index) {
  const motorcycles = getMotorcycles();
  if (!motorcycles[index]) {
    return;
  }

  motorcycles[index].status = "paid";
  motorcycles[index].payment = motorcycles[index].payment || {
    method: "cash",
    reference: `MANUAL-${Date.now()}`,
    date: new Date().toISOString().slice(0, 10)
  };
  saveMotorcycles(motorcycles);
  renderMotorcycles();
  showMessage(`Payment recorded for ${motorcycles[index].plate}.`, "success");
}

function deleteMotorcycle(index) {
  const motorcycles = getMotorcycles();
  if (!motorcycles[index]) {
    return;
  }

  const plate = motorcycles[index].plate;
  motorcycles.splice(index, 1);
  saveMotorcycles(motorcycles);
  renderMotorcycles();
  showMessage(`Record deleted for ${plate}.`, "info");
}

seedData();
initTheme();
initPasswordToggles();
initModals();
initLoginPage();
initForgotPasswordPage();
initRegisterPage();
initDashboardPage();
initUsersPage();
initUserDetailsPage();

window.verifyMotorcycle = verifyMotorcycle;
window.markAsPaid = markAsPaid;
window.deleteMotorcycle = deleteMotorcycle;
window.openModal = openModal;
window.closeModal = closeModal;
window.openPaymentModal = openPaymentModal;
