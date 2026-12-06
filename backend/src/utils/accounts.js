const Admin = require("../models/Admin");
const User = require("../models/User");

async function findAccountByEmail(email) {
  const normalized = String(email).toLowerCase().trim();
  const admin = await Admin.findOne({ email: normalized });
  if (admin) {
    return { doc: admin, role: "ADMIN", json: { ...admin.toJSON(), isActive: true } };
  }
  const user = await User.findOne({ email: normalized });
  if (user) {
    const json = user.toJSON();
    return { doc: user, role: json.role, json };
  }
  return null;
}

async function findAccountById(id) {
  const admin = await Admin.findById(id);
  if (admin) {
    return { doc: admin, role: "ADMIN", json: { ...admin.toJSON(), isActive: true } };
  }
  const user = await User.findById(id);
  if (user) {
    const json = user.toJSON();
    return { doc: user, role: json.role, json };
  }
  return null;
}

async function getAllAccounts() {
  const [admins, users] = await Promise.all([
    Admin.find().sort({ createdAt: 1 }),
    User.find().sort({ createdAt: 1 }),
  ]);

  const adminList = admins.map((a) => ({ ...a.toJSON(), isActive: true }));
  const userList = users.map((u) => u.toJSON());

  return [...adminList, ...userList];
}

async function getTeamMemberIds(managerId) {
  const members = await User.find({ managerId }).select("_id");
  return members.map((m) => m._id.toString());
}

module.exports = {
  findAccountByEmail,
  findAccountById,
  getAllAccounts,
  getTeamMemberIds,
};
