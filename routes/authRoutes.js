const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../db");

const authMiddleware = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");
const allowDepartment = require("../middleware/departmentMiddleware");

const router = express.Router();
router.post("/register", async (req, res) => {
  const { username, password, role, department } = req.body;

  const [existing] = await db.query(
    "SELECT * FROM users WHERE username = ?",
    [username]
  );

  if (existing.length > 0) {
    return res.status(400).json({ message: "Username already exists" });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  await db.query(
    "INSERT INTO users (username, password, role, department) VALUES (?, ?, ?, ?)",
    [username, hashedPassword, role, department]
  );

  res.status(201).json({ message: "User registered successfully" });
});
router.post("/login", async (req, res) => {
  const { username, password } = req.body;

  const [users] = await db.query(
    "SELECT * FROM users WHERE username = ?",
    [username]
  );

  if (users.length === 0) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const user = users[0];
  const match = await bcrypt.compare(password, user.password);

  if (!match) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = jwt.sign(
    {
      id: user.id,
      role: user.role,
      department: user.department
    },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  res.json({ token });
});

router.get(
  "/admin",
  authMiddleware,
  allowRoles("admin"),
  (req, res) => {
    res.json({ message: "Admin access granted" });
  }
);
router.get(
  "/finance",
  authMiddleware,
  allowDepartment("Finance"),
  (req, res) => {
    res.json({ message: "Finance data accessed" });
  }
);
router.get("/users/:id", authMiddleware, (req, res) => {
  if (req.user.role !== "admin" && req.user.id != req.params.id) {
    return res.status(403).json({ message: "Access denied" });
  }

  res.json({ message: "User data accessed" });
});
module.exports = router;
