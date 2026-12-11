const connectDB = require('../config/db');
const app = require('../server');

let connectionPromise;

module.exports = async (req, res) => {
  connectionPromise ||= connectDB();
  await connectionPromise;
  return app(req, res);
};
