const brandService = require("../services/brand.service");

async function listBrands(_req, res) {
  const brands = await brandService.listBrands();
  res.status(200).json(brands);
}

module.exports = { listBrands };
