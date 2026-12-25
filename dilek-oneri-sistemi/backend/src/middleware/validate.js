const Joi = require('joi');

const messages = {
  'any.required': '{#label} zorunludur',
  'string.base': '{#label} metin olmalıdır',
  'string.empty': '{#label} boş bırakılamaz',
  'string.min': '{#label} en az {#limit} karakter olmalıdır',
  'string.max': '{#label} en fazla {#limit} karakter olabilir',
  'any.only': '{#label} geçerli bir değer değil',
  'number.base': '{#label} sayı olmalıdır',
  'number.min': '{#label} en az {#limit} olmalıdır',
  'number.max': '{#label} en fazla {#limit} olabilir',
  'boolean.base': '{#label} doğru/yanlış olmalıdır',
};

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
      messages,
    });
    if (error) {
      return res.status(400).json({
        error: error.details[0].message,
        details: error.details.map((d) => ({ field: d.path.join('.'), message: d.message })),
      });
    }
    // Express 5'te req.query salt okunurdur; doğrulanmış değeri ayrı bir alanda tutuyoruz.
    req.valid = { ...(req.valid || {}), [source]: value };
    next();
  };
}

module.exports = { validate, Joi };
