# form-data-encoder

Encode `FormData` content as `multipart/form-data` or another multipart subtype.

[![Code Coverage](https://codecov.io/github/octet-stream/form-data-encoder/coverage.svg?branch=main)](https://codecov.io/github/octet-stream/form-data-encoder?branch=main)
[![CI](https://github.com/octet-stream/form-data-encoder/workflows/CI/badge.svg)](https://github.com/octet-stream/form-data-encoder/actions/workflows/ci.yml)
[![TypeScript Types](https://github.com/octet-stream/form-data-encoder/actions/workflows/typescript.yml/badge.svg)](https://github.com/octet-stream/form-data-encoder/actions/workflows/typescript.yml)

## Requirements

- Node.js v18.0.0 or higher, or another JavaScript runtime that supports `TextEncoder`, `TextDecoder`, `WeakMap`, `WeakSet`, and async generator functions.
- For TypeScript users, tsc v4.3 or higher.

## Installation

You can install this package using npm:

```sh
npm install form-data-encoder
```

Or with Yarn:

```sh
yarn add form-data-encoder
```

Or with pnpm:

```sh
pnpm add form-data-encoder
```

## Usage

1. The simpliest example is sending data via fetch.
Create a `FormDataEncoder` instance with the `FormData` you want to encode,
then pass `stream()` method's result as body to `fetch`,
along with headers supplied by the instance:

```js
import {FormDataEncoder} from "form-data-encoder"

const form = new FormData()

form.set("greeting", "Hello, World!")
form.set("file", new File(["On Soviet Moon landscape see binoculars through YOU"], "file.txt"))

const encoder = new FormDataEncoder(form)

const options = {
  method: "post",

  // Set the request headers provided by the encoder.
  // The `headers` property has `Content-Type` and `Content-Length` headers.
  headers: encoder.headers,

  // This option must be set when sending ReadableStream body. See: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch#streaming_the_request_body
  duplex: "half",

  // Create a Readable stream from the encoder.
  // You can omit `Readable.from` for HTTP clients that support async iterables as request bodies.
  // The encoder yields chunks of multipart/form-data as node-fetch consumes the stream.
  body: encoder.stream()
}

const response = await fetch("https://httpbin.org/post", options)

console.log(await response.json())
```

2. The encoder supports different spec-compatible FormData implementations. Here it is with [`formdata-node`](https://github.com/octet-stream/form-data):

```js
import {Readable} from "stream"

import {FormDataEncoder} from "form-data-encoder"
import {FormData} from "formdata-node"

const form = new FormData()

form.set("field", "Some value")
form.set("file", new File(["File content goes here"], "file.txt"))

const encoder = new FormDataEncoder(form)

const options = {
  method: "post",
  headers: encoder.headers,

  // Note that unlike the `stream()` method, this one will read the whole form-data content into the memory *before* the body is sent.
  body: await encoder.bytes()
}

await fetch("https://httpbin.org/post", options)
```

3. The encoder supports both `Symbol.asyncIterator` and `Symbol.iterator`. For example, you can convert FormData content into a `Blob` like this:

```js
import {Readable} from "stream"

import {FormDataEncoder} from "form-data-encoder"
import {fileFromPath} from "formdata-node/file-from-path"

const form = new FormData()

form.set("field", "Just a random string")
form.set("file", new File(["Using files is class amazing"], "file.txt"))
form.set("fileFromPath", await fileFromPath("path/to/a/file.txt"))

// Note 1: When using a native Blob or fetch-blob@2, you may need to provide a boundary string for your FormDataEncoder instance
// because Blob lowercases the `type` option and the default boundary may contain both lowercase and uppercase letters. A string from Math.random() should be enough:
// const encoder = new FormDataEncoder(form, String(Math.random()))
const encoder = new FormDataEncoder(form)

const options = {
  method: "post",

  // Note 2: With fetch-blob@2, you may need to convert the encoder's parts to an array first:
  // new Blob([...encoder], {type: encoder.contentType})
  // Under the hood, `Symbol.iterator` calls the `parts()` method, and you can use it directly if you need.
  body: new Blob(encoder, {type: encoder.contentType})
}

const response = await fetch("https://httpbin.org/post", options)

console.log(await response.json())
```

4. Here's how to convert FormData to a Blob using an async iterator:

```js
import {FormData} from "formdata-polyfill/esm-min.js"
import {FormDataEncoder} from "form-data-encoder"
import {blobFrom} from "fetch-blob/from.js"

import Blob from "fetch-blob"
import fetch from "node-fetch"

// This approach may require much more RAM than the previous one.
async function toBlob(form) {
  const encoder = new FormDataEncoder(form)
  const chunks = []

  // This will call `Symbol.asyncIterator` method available on every `FormDataEncoder` instance
  for await (const chunk of encoder) {
    chunks.push(chunk)
  }

  return new Blob(chunks, {type: encoder.contentType})
}

const form = new FormData()

form.set("name", "John Doe")
form.set("avatar", await blobFrom("path/to/an/avatar.png"), "avatar.png")

const options = {
  method: "post",
  body: await toBlob(form)
}

await fetch("https://httpbin.org/post", options)
```

5. Another way to convert FormData parts to a Blob using `form-data-encoder` is to create a Blob-like class:

```js
import {Readable} from "stream"

import {FormDataEncoder} from "form-data-encoder"
import {FormData} from "formdata-polyfill/esm-min.js"
import {blobFrom} from "fetch-blob/from.js"

import Blob from "fetch-blob"
import fetch from "node-fetch"

class BlobDataItem {
  #encoder
  #size
  #type

  constructor(encoder) {
    this.#encoder = encoder
    this.#size = encoder.headers["Content-Length"]
    this.#type = encoder.headers["Content-Type"]
  }

  get type() {
    return this.#type
  }

  get size() {
    return this.#size
  }

  stream() {
    return Readable.from(this.#encoder)
  }

  get [Symbol.toStringTag]() {
    return "Blob"
  }
}

const form = new FormData()

form.set("name", "John Doe")
form.set("avatar", await blobFrom("path/to/an/avatar.png"), "avatar.png")

const encoder = new FormDataEncoder(form)

// Note that node-fetch@2 performs stricter checks on Blob objects. You may need to wrap BlobDataItem in a Blob before using it as the request body.
const blob = new BlobDataItem(encoder) // or new Blob([new BlobDataItem(encoder)], {type: encoder.contentType})

const options = {
  method: "post",
  body: blob
}

await fetch("https://httpbin.org/post", options)
```

6. If your HTTP client supports async iterables, you can use the encoder like this:

```js
import {FormDataEncoder} from "form-data-encoder"
import {FormData} from "formdata-node"

import fetch from "node-fetch"

const form = new FormData()

form.set("field", "My hovercraft is full of eels")

const encoder = new FormDataEncoder(form)

const options = {
  method: "post",
  headers: encoder.headers,
  body: encoder
}

await fetch("https://httpbin.org/post", options)
```

7. To encode a `multipart/mixed` body, set `multipartSubtype` to `"mixed"`.

```js
import {FormData, File} from "formdata-node"
import {FormDataEncoder} from "form-data-encoder"

const form = new FormData()

form.append("note", "Hello!")
form.append("data", new File(["{}"], "data.json", {type: "application/json"}))

const encoder = new FormDataEncoder(form, {multipartSubtype: "mixed"})

console.log(encoder.contentType) // multipart/mixed; boundary=...
```

The encoder preserves the order of the parts and the media type of each file.
It emits `Content-Disposition` only for `multipart/form-data`, so other subtypes
omit field names and filenames. The encoder provides multipart framing and does
not add subtype-specific parameters or headers.

## API

### `class FormDataEncoder`

##### `constructor(form[, boundary, options])`

  - **{FormDataLike}** form - FormData object to encode. This object must be a spec-compatible FormData implementation.
  - **{string}** [boundary] - An optional boundary string that will be used by the encoder. If no boundary is provided, FormDataEncoder generates one automatically.
  - **{object}** [options] - FormDataEncoder options.
  - **{string}** [options.multipartSubtype = "form-data"] - A case-insensitive [media subtype name](https://www.rfc-editor.org/rfc/rfc6838#section-4.2), such as `"mixed"` or `"alternative"`. Omit the `multipart/` prefix and any parameters. Invalid names throw a `TypeError`.
  - **{boolean}** [options.enableAdditionalHeaders = false] - When enabled, the encoder emits additional headers for each part, such as `Content-Length`. Web clients do not include these headers. Enabling this option may cause errors if the receiver does not accept additional headers in `multipart/form-data`.

Creates a multipart encoder. You can also pass `options` as the second argument to use an automatically generated boundary.

#### Instance properties

##### `boundary`

Returns the boundary string.

##### `contentType`

Returns the Content-Type header value.

##### `contentLength`

Returns the Content-Length header value, if known.

##### `headers`

Returns a headers object with Content-Type and, when known, Content-Length.

#### Instance methods

##### `parts(): IterableIterator<FormDataEncoderPart, void, undefined>`

Creates an iterator over form-data parts, including their metadata.
This method **will not** read files or split large values into smaller chunks.

##### `stream(): ReadableStream<Uint8Array<ArrayBuffer>>`

Returns a [`ReadableStream`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream) which upon reading returns the data contained within the multipart-encoded form-data.

##### `[Symbol.iterator](): IterableIterator<FormDataEncoderPart>`

An alias for the `parts()` method.

##### `[Symbol.asyncIterator](): AsyncIterableIterator<Uint8Array<ArrayBuffer>, void, undefined>`

Iterates over the encoded bytes from `stream()`.

### `isFile(value): boolean`

Checks whether a value is a file-like object.

  - **{unknown}** value - a value to test

### `isFormData(value): boolean`

Checks whether a value is a FormData-like object.

  - **{unknown}** value - a value to test
