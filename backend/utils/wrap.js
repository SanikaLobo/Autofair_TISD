// Express 4 does not catch errors from async handlers: send them to the error handler in app.js
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
