const { Brand } = require("../models/Brand");

async function listBrands() {
  return Brand.find({}, { _id: 0, type: 1, symbol: 1, tintHex: 1 })
    .sort({ type: 1 })
    .lean();
}

module.exports = { listBrands };
