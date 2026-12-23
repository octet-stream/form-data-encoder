export const CR = "%0D"
export const LF = "%0A"
export const Q = "%22"

/**
 * Escape fieldname following the spec requirements.
 *
 * See: https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#multipart-form-data
 *
 * @param name A fieldname to escape
 *
 * @api private
 */
export const escapeName = (name: unknown) =>
  String(name).replace(/\r/g, CR).replace(/\n/g, LF).replace(/"/g, Q)
