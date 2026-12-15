const mongoose = require("mongoose");
const { SCHEMA_OPTIONS, brandSubSchema } = require("./schemaHelpers");

const brandSchema = new mongoose.Schema({}, SCHEMA_OPTIONS);
brandSchema.add(brandSubSchema);

// No catálogo, type é o nome livre da marca e tintHex o nome da cor (ex.: "red"),
// diferente do uso embutido em Subscription/Activity.
brandSchema.path("type", { type: String, required: true, unique: true, trim: true });
brandSchema.path("symbol", { type: String, required: true, trim: true });
brandSchema.path("tintHex", { type: String, required: true, trim: true });

const Brand = mongoose.model("Brand", brandSchema);

module.exports = { Brand };
