const requireRoles = require("./requireRoles");

module.exports = requireRoles(["treasurer", "super_admin"], "Access denied: Treasurers only");
