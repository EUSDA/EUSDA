function requireRoles(allowedRoles, deniedMessage = "Access denied: Insufficient permissions") {
  const allowedSet = new Set(allowedRoles);
  return (req, res, next) => {
    const role = req.user?.role;
    if (!role || !allowedSet.has(role)) {
      return res.status(403).json({ message: deniedMessage });
    }
    return next();
  };
}

module.exports = requireRoles;
