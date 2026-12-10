const requireRoles = require("./requireRoles");

module.exports = requireRoles(["admin", "super_admin"], "Access denied: Admins only");
