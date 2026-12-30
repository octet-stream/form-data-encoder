import type {FileLike} from "./types/FileLike.ts"
import type {FormDataEntryValue, FormDataLike} from "./types/FormDataLike.ts"
import {
  clonePart,
  consumeFormParts,
  getStreamIterator
} from "./utils/consume.ts"
import {createBoundary} from "./utils/createBoundary.ts"
import {escapeName} from "./utils/escapeName.ts"
import type {FormDataEncoderHeaders, RawHeaders} from "./utils/Headers.ts"
import {isFile} from "./utils/isFile.ts"
import {isFormData} from "./utils/isFormData.ts"
import {isPlainObject} from "./utils/isPlainObject.ts"
import {normalizeValue} from "./utils/normalizeValue.ts"
import {proxyHeaders} from "./utils/proxyHeaders.ts"

export type FormDataEncoderPart = Uint8Array<ArrayBuffer> | FileLike

export type FormDataBytes = Uint8Array<ArrayBuffer>

export interface FormDataEncoderOptions {
  /**
   * Multipart subtype, without the `multipart/` prefix. Defaults to `form-data`.
   * Other subtypes omit the form-data Content-Disposition header on each part.
   */
  multipartSubtype?: string

  /**
   * When enabled, the encoder will emit additional per part headers, such as `Content-Length`.
   *
   * Please note that the web clients do not include these, so when enabled this option might cause an error if `multipart/form-data` does not consider additional headers.
   *
   * Defaults to `false`.
   */
  enableAdditionalHeaders?: boolean
}

// RFC 6838, section 4.2, restricted-name
const subtypePattern = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,126}$/i

const readonlyProp: PropertyDescriptor = {writable: false, configurable: false}

/**
 * Implements [`multipart/form-data` encoding algorithm](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#multipart/form-data-encoding-algorithm),
 * allowing to add support for spec-comliant [`FormData`](https://developer.mozilla.org/en-US/docs/Web/API/FormData) to an HTTP client.
 */
export class FormDataEncoder {
  readonly #CRLF: string = "\r\n"

  readonly #CRLF_BYTES: FormDataBytes

  readonly #CRLF_BYTES_LENGTH: number

  readonly #DASHES = "-".repeat(2)

  /**
   * TextEncoder instance
   */
  readonly #encoder = new TextEncoder()

  /**
   * Returns form-data footer bytes
   */
  readonly #footer: FormDataBytes

  /**
   * FormData instance
   */
  readonly #form: [string, FormDataEntryValue][]

  /**
   * Instance options
   */
  readonly #options: FormDataEncoderOptions

  /**
   * Returns boundary string
   */
  readonly boundary: string

  /**
   * Returns Content-Type header
   */
  readonly contentType: string

  /**
   * Returns Content-Length header
   */
  readonly contentLength: string | undefined

  /**
   * Returns headers object with Content-Type and Content-Length header
   */
  readonly headers: Readonly<FormDataEncoderHeaders>

  /**
   * Creates a multipart/form-data encoder.
   *
   * @param form FormData object to encode. This object must be a spec-compatible FormData implementation.
   *
   * @example
   *
   * ```js
   * import {Readable} from "stream"
   *
   * import {FormData, File, fileFromPath} from "formdata-node"
   * import {FormDataEncoder} from "form-data-encoder"
   *
   * import fetch from "node-fetch"
   *
   * const form = new FormData()
   *
   * form.set("field", "Just a random string")
   * form.set("file", new File(["Using files is class amazing"], "file.txt"))
   * form.set("fileFromPath", await fileFromPath("path/to/a/file.txt"))
   *
   * const encoder = new FormDataEncoder(form)
   *
   * const options = {
   *   method: "post",
   *   headers: encoder.headers,
   *   body: Readable.from(encoder)
   * }
   *
   * const response = await fetch("https://httpbin.org/post", options)
   *
   * console.log(await response.json())
   * ```
   */
  constructor(form: FormDataLike)

  /**
   * Creates multipart/form-data encoder with custom boundary string.
   *
   * @param form FormData object to encode. This object must be a spec-compatible FormData implementation.
   * @param boundary An optional boundary string that will be used by the encoder. If there's no boundary string is present, Encoder will generate it automatically.
   */
  constructor(form: FormDataLike, boundary: string)

  /**
   * Creates a multipart encoder with additional options.
   *
   * @param form FormData object to encode. This object must be a spec-compatible FormData implementation.
   * @param options Additional options
   */
  constructor(form: FormDataLike, options: FormDataEncoderOptions)
  constructor(
    form: FormDataLike,
    boundary: string,
    options?: FormDataEncoderOptions
  )
  constructor(
    form: FormDataLike,
    boundaryOrOptions?: string | FormDataEncoderOptions,
    options?: FormDataEncoderOptions
  ) {
    if (!isFormData(form)) {
      throw new TypeError("Expected first argument to be a FormData instance.")
    }

    let boundary: string | undefined
    if (isPlainObject(boundaryOrOptions)) {
      options = boundaryOrOptions
    } else {
      boundary = boundaryOrOptions
    }

    // Use default generator when the boundary argument is not present
    if (!boundary) {
      boundary = `form-data-encoder-${createBoundary()}`
    }

    if (typeof boundary !== "string") {
      throw new TypeError("Expected boundary argument to be a string.")
    }

    if (options && !isPlainObject(options)) {
      throw new TypeError("Expected options argument to be an object.")
    }

    const {multipartSubtype = "form-data", enableAdditionalHeaders = false} =
      options ?? {}

    if (
      typeof multipartSubtype !== "string" ||
      !subtypePattern.test(multipartSubtype)
    ) {
      throw new TypeError("Expected a valid multipart subtype name.")
    }

    this.#form = Array.from(form.entries())

    this.#options = {
      multipartSubtype: multipartSubtype.toLowerCase(),
      enableAdditionalHeaders
    }

    this.#CRLF_BYTES = this.#encoder.encode(this.#CRLF)
    this.#CRLF_BYTES_LENGTH = this.#CRLF_BYTES.byteLength

    this.boundary = boundary
    this.contentType = `multipart/${this.#options.multipartSubtype}; boundary=${this.boundary}`

    this.#footer = this.#encoder.encode(
      `${this.#DASHES}${this.boundary}${this.#DASHES}${this.#CRLF.repeat(2)}`
    )

    const headers: RawHeaders = {
      "Content-Type": this.contentType
    }

    const contentLength = this.#getContentLength()
    if (contentLength) {
      this.contentLength = contentLength
      headers["Content-Length"] = contentLength
    }

    this.headers = proxyHeaders(Object.freeze(headers))

    // Make sure following properties read-only in runtime.
    Object.defineProperties(this, {
      boundary: readonlyProp,
      contentType: readonlyProp,
      contentLength: readonlyProp,
      headers: readonlyProp
    })
  }

  #getFieldHeader(name: string, value: FormDataEncoderPart): FormDataBytes {
    const file = isFile(value)
    let header = `${this.#DASHES}${this.boundary}`

    if (this.#options.multipartSubtype === "form-data") {
      header += `${this.#CRLF}Content-Disposition: form-data; name="${escapeName(name)}"`
      if (file) {
        header += `; filename="${escapeName(value.name)}"`
      }
    }

    if (file) {
      header += `${this.#CRLF}Content-Type: ${value.type || "application/octet-stream"}`
    }

    if (this.#options.enableAdditionalHeaders === true) {
      const size = file ? value.size : value.byteLength
      if (size != null && !isNaN(size)) {
        header += `${this.#CRLF}Content-Length: ${size}`
      }
    }

    return this.#encoder.encode(`${header}${this.#CRLF.repeat(2)}`)
  }

  /**
   * Returns form-data content length
   */
  #getContentLength(): string | undefined {
    let length = 0

    for (const [name, raw] of this.#form) {
      const value = isFile(raw)
        ? raw
        : this.#encoder.encode(normalizeValue(raw))

      const size = isFile(value) ? value.size : value.byteLength

      // Return `undefined` if encountered part without known size
      if (size == null || isNaN(size)) {
        return undefined
      }

      length += this.#getFieldHeader(name, value).byteLength

      length += size

      length += this.#CRLF_BYTES_LENGTH
    }

    return String(length + this.#footer.byteLength)
  }

  /**
   * Reads muiltipart-encoded data from the form and returns Uint8Array
   *
   * Takes `onSideError` callback that will be called if the form has no known `content-length`.
   *
   * The callback **must** throw an error.
   */
  async #readBytes(onSizeError: () => never): Promise<FormDataBytes> {
    if (!this.contentLength) {
      onSizeError()
    }

    const view = new Uint8Array(Number(this.contentLength))

    let offset = 0
    for await (const chunk of consumeFormParts(this.values())) {
      view.set(chunk, offset)
      offset += chunk.length
    }

    return view
  }

  /**
   * Creates an iterator allowing to go through form-data parts (with metadata).
   * This method **will not** read the files and **will not** split values big into smaller chunks.
   *
   * Using this method, you can convert form-data content into Blob:
   *
   * @example
   *
   * ```ts
   * import {Readable} from "stream"
   *
   * import {FormDataEncoder} from "form-data-encoder"
   *
   * import {FormData} from "formdata-polyfill/esm-min.js"
   * import {fileFrom} from "fetch-blob/form.js"
   * import {File} from "fetch-blob/file.js"
   * import {Blob} from "fetch-blob"
   *
   * import fetch from "node-fetch"
   *
   * const form = new FormData()
   *
   * form.set("field", "Just a random string")
   * form.set("file", new File(["Using files is class amazing"]))
   * form.set("fileFromPath", await fileFrom("path/to/a/file.txt"))
   *
   * const encoder = new FormDataEncoder(form)
   *
   * const options = {
   *   method: "post",
   *   body: new Blob(encoder, {type: encoder.contentType})
   * }
   *
   * const response = await fetch("https://httpbin.org/post", options)
   *
   * console.log(await response.json())
   * ```
   */
  // TODO: Deprecate and rename to `parts()`
  *parts(): Generator<FormDataEncoderPart, void, undefined> {
    for (const [name, raw] of this.#form) {
      const value = isFile(raw)
        ? raw
        : this.#encoder.encode(normalizeValue(raw))

      yield this.#getFieldHeader(name, value)

      yield value

      yield this.#CRLF_BYTES
    }

    yield this.#footer
  }

  /**
   * Creates an iterator allowing to go through form-data parts (with metadata).
   * This method **will not** read the files and **will not** split values big into smaller chunks.
   *
   * Using this method, you can convert form-data content into Blob:
   *
   * @deprecated Use `parts()` method instead
   *
   * @example
   *
   * ```ts
   * import {Readable} from "stream"
   *
   * import {FormDataEncoder} from "form-data-encoder"
   *
   * import {FormData} from "formdata-polyfill/esm-min.js"
   * import {fileFrom} from "fetch-blob/form.js"
   * import {File} from "fetch-blob/file.js"
   * import {Blob} from "fetch-blob"
   *
   * import fetch from "node-fetch"
   *
   * const form = new FormData()
   *
   * form.set("field", "Just a random string")
   * form.set("file", new File(["Using files is class amazing"]))
   * form.set("fileFromPath", await fileFrom("path/to/a/file.txt"))
   *
   * const encoder = new FormDataEncoder(form)
   *
   * const options = {
   *   method: "post",
   *   body: new Blob(encoder, {type: encoder.contentType})
   * }
   *
   * const response = await fetch("https://httpbin.org/post", options)
   *
   * console.log(await response.json())
   * ```
   */
  *values(): IterableIterator<FormDataEncoderPart, void, undefined> {
    yield* this.parts()
  }

  /**
   * Creates an async iterator allowing to perform the encoding by portions.
   * This method reads through files and splits big values into smaller pieces (65536 bytes per each).
   *
   * @deprecated Use `stream()` method to read multipart-encoded form data via `ReadableStream` instead.
   *
   * @example
   *
   * ```ts
   * import {Readable} from "stream"
   *
   * import {FormData, File, fileFromPath} from "formdata-node"
   * import {FormDataEncoder} from "form-data-encoder"
   *
   * import fetch from "node-fetch"
   *
   * const form = new FormData()
   *
   * form.set("field", "Just a random string")
   * form.set("file", new File(["Using files is class amazing"], "file.txt"))
   * form.set("fileFromPath", await fileFromPath("path/to/a/file.txt"))
   *
   * const encoder = new FormDataEncoder(form)
   *
   * const options = {
   *   method: "post",
   *   headers: encoder.headers,
   *   body: Readable.from(encoder.encode()) // or Readable.from(encoder)
   * }
   *
   * const response = await fetch("https://httpbin.org/post", options)
   *
   * console.log(await response.json())
   * ```
   */
  async *encode(): AsyncIterableIterator<FormDataBytes> {
    for (const part of this.parts()) {
      if (isFile(part)) {
        yield* getStreamIterator(part.stream())
      } else {
        yield* clonePart(part)
      }
    }
  }

  /**
   * Returns a [`Promise`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise) that resolves with a string containing the contents of the multipart-encoded form-data, interpreted as UTF-8.
   *
   * @throws if the FormData content does not have known length. Use stream method if you send such data.
   *
   * @example
   *
   * ```ts
   * import {FormDataEncoder} from "form-data-encoder"
   *
   * const form = new FormData()
   *
   * form.set("field", "My hovercraft is full of eels")
   *
   * const encoder = new FormDataEncoder(form)
   *
   * const params = {
   *   method: "post",
   *   headers: encoder.headers,
   *
   *   // Remember: This method will read the entire FormData contents into the memory
   *   body: await encoder.arrayBuffer()
   * }
   *
   * const reponse = await fetch("https://httpbin.org/post", params)
   * ```
   */
  async text(): Promise<string> {
    if (!this.contentLength) {
      throw new Error(
        "Unable to create string: The whole size of the form is unknown. Please, use .textStream() method instead."
      )
    }

    const decoder = new TextDecoder()

    let result = ""
    for await (const chunk of consumeFormParts(this.parts())) {
      result += decoder.decode(chunk, {stream: true})
    }

    result += decoder.decode()

    return result
  }

  /**
   * Returns a new [`ReadableStream`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream) that allows to read `multipart/form-data` content as `UTF-8` decoded strings.
   * It is equivalent to piping `encoder.stream()` through a [`TextDecoderStream`](https://developer.mozilla.org/en-US/docs/Web/API/TextDecoderStream/TextDecoderStream) set up with `UTF-8`.
   *
   * @example
   *
   * ```ts
   * import {FormDataEncoder} from "form-data-encoder"
   *
   * const form = new FormData()
   *
   * form.set("field", "My hovercraft is full of eels")
   *
   * const encoder = new FormDataEncoder(form)
   *
   * const params = {
   *   method: "post",
   *   headers: encoder.headers,
   *   body: encoder.textStream()
   * }
   *
   * const reponse = await fetch("https://httpbin.org/post", params)
   * ```
   */
  textStream(): ReadableStream<string> {
    const decoder = new TextDecoderStream()
    const stream = this.stream()

    return stream.pipeThrough(decoder)
  }

  /**
   * Returns a [`Promise`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise) that resolves with the contents of the muiltipart-encoded form-data as binary data contained in an [`ArrayBuffer`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/ArrayBuffer).
   *
   * @throws if the FormData content does not have known length. Use stream method if you send such data.
   *
   * @example
   *
   * ```ts
   * import {FormDataEncoder} from "form-data-encoder"
   *
   * const form = new FormData()
   *
   * form.set("field", "My hovercraft is full of eels")
   *
   * const encoder = new FormDataEncoder(form)
   *
   * const params = {
   *   method: "post",
   *   headers: encoder.headers,
   *
   *   // Remember: This method will read the entire FormData contents into the memory
   *   body: await encoder.arrayBuffer()
   * }
   *
   * const reponse = await fetch("https://httpbin.org/post", params)
   * ```
   */
  async arrayBuffer(): Promise<ArrayBuffer> {
    const view = await this.#readBytes(() => {
      throw new Error(
        "Unable to create ArrayBuffer: The whole size of the form is unknown. Please, use .stream() method instead."
      )
    })

    return view.buffer
  }

  /**
   * Returns a [`Promise`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise) that resolves with the contents of the muiltipart-encoded form-data as binary data contained in an [`Uint8Array`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Uint8Array).
   *
   * @throws if the FormData content does not have known length. Use stream method if you send such data.
   *
   * @example
   *
   * ```ts
   * import {FormDataEncoder} from "form-data-encoder"
   *
   * const form = new FormData()
   *
   * form.set("field", "My hovercraft is full of eels")
   *
   * const encoder = new FormDataEncoder(form)
   *
   * const params = {
   *   method: "post",
   *   headers: encoder.headers,
   *
   *   // Remember: This method will read the entire FormData contents into the memory
   *   body: await encoder.bytes()
   * }
   *
   * const reponse = await fetch("https://httpbin.org/post", params)
   * ```
   */
  async bytes(): Promise<FormDataBytes> {
    return this.#readBytes(() => {
      throw new Error(
        "Unable to create Uint8Array: The whole size of the form is unknown. Please, use .stream() method instead."
      )
    })
  }

  /**
   * Returns a [`ReadableStream`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream) which upon reading returns the data contained within the multipart-encoded form-data.
   *
   * @example
   *
   * ```ts
   * import {FormDataEncoder} from "form-data-encoder"
   *
   * const form = new FormData()
   *
   * form.set("field", "My hovercraft is full of eels")
   *
   * const encoder = new FormDataEncoder(form)
   *
   * const params = {
   *   method: "post",
   *   headers: encoder.headers,
   *   duplex: "half",
   *   body: encoder.stream()
   * }
   *
   * const reponse = await fetch("https://httpbin.org/post", params)
   * ```
   */
  stream(): ReadableStream<FormDataBytes> {
    const iterator = consumeFormParts(this.parts(), true)

    return new ReadableStream<FormDataBytes>({
      async pull(controller) {
        const result = await iterator.next()

        if (result.done) {
          return queueMicrotask(() => controller.close())
        }

        controller.enqueue(result.value)
      },

      async cancel() {
        await iterator.return()
      }
    })
  }

  /**
   * Creates an iterator allowing to read through the encoder data using for...of loops
   */
  [Symbol.iterator](): IterableIterator<FormDataEncoderPart> {
    return this.parts()
  }

  /**
   * Creates an **async** iterator allowing to read through the encoder data using for-await...of loops
   */
  async *[Symbol.asyncIterator](): AsyncIterableIterator<FormDataBytes> {
    yield* getStreamIterator(this.stream())
  }
}
