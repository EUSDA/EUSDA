const requireRoles = require("./requireRoles");

module.exports = requireRoles(["super_admin"], "Access denied: Super admins only");
