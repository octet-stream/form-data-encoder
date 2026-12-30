# form-data-encoder

Encode `FormData` content as `multipart/form-data`.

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

Or with pnpm:

```sh
pnpm add form-data-encoder
```

## Usage

1. The simplest example is sending data via fetch.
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
  // The headers include Content-Type and, when known, Content-Length.
  headers: encoder.headers,

  // This option must be set when sending ReadableStream body. See: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch#streaming_the_request_body
  duplex: "half",

  // Create a Readable stream from the encoder.
  // The encoder yields multipart bytes as fetch consumes the stream.
  body: encoder.stream()
}

const response = await fetch("https://httpbin.org/post", options)

console.log(await response.json())
```

2. The encoder supports different spec-compatible FormData implementations.
Here it is with [`formdata-node`](https://github.com/octet-stream/form-data):

```js
import {Readable} from "stream"

import {FormDataEncoder} from "form-data-encoder"
import {File, FormData} from "formdata-node"

const form = new FormData()

form.set("field", "Some value")
form.set("file", new File(["File content goes here"], "file.txt"))

const encoder = new FormDataEncoder(form)

const options = {
  method: "post",
  headers: encoder.headers,

  // In this example I'm going to utilize the `bytes()` method to pass the data as Uint8Array to fetch.
  // It is not required for any FormData implementation, it's just another way to send the data.
  // Note that unlike the `stream()` method, this one will read the whole form-data content into the memory *before* the body is sent.
  body: await encoder.bytes()
}

await fetch("https://httpbin.org/post", options)
```

3. You can create a Blob from `parts()` output. This method yields multipart-encoded form data parts:

```js
import {FormDataEncoder, isFile} from "form-data-encoder"

const form = new FormData()

form.set("file", new Blob(["File content"]), "file.txt")

const encoder = new FormDataEncoder(form)

const options = {
  method: "post",
  headers: encoder.headers,
  body: new Blob(Array.from(encoder.parts()), {types: encoder.headers})
}

const response = await fetch("https://httpbin.org/post", options)

console.log(await response.json())
```

4. If your HTTP client supports async iterables, you can use the encoder like this:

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

const response = await fetch("https://httpbin.org/post", options)

console.log(await response.json())
```

## API

### `class FormDataEncoder`

##### `constructor(form[, boundary, options])`

  - **{FormDataLike}** form - FormData object to encode. This object must be a spec-compatible FormData implementation.
  - **{string}** [boundary] - An optional boundary string that will be used by the encoder. If no boundary is provided, FormDataEncoder generates one automatically.
  - **{object}** [options] - FormDataEncoder options.
  - **{boolean}** [options.enableAdditionalHeaders = false] - When enabled, the encoder emits additional headers for each part, such as `Content-Length`. Web clients do not include these headers. Enabling this option may cause errors if the receiver does not accept additional headers in `multipart/form-data`.

Creates a `multipart/form-data` encoder.

#### Instance properties

##### `boundary`

Returns the boundary string.

##### `contentType`

Returns the Content-Type header value.

##### `contentLength`

Returns the Content-Length header value, if known.

##### `headers`

Returns a headers object with Content-Type and, when known, Content-Length. Header lookup is case insensitive.

#### Instance methods

##### `parts(): IterableIterator<FormDataEncoderPart, void, undefined>`

Creates an iterator over form-data parts, including their metadata.
This method **will not** read files or split large values into smaller chunks.

##### `stream(): ReadableStream<Uint8Array<ArrayBuffer>>`

Returns a [`ReadableStream`](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream) which upon reading returns the data contained within the multipart-encoded form-data.

##### `text(): Promise<string>`

Reads the entire form as UTF-8 text. Requires a known content length. Binary file contents may not decode correctly as UTF-8.

##### `textStream(): ReadableStream<string>`

Streams the encoded form as UTF-8 decoded strings.

##### `arrayBuffer(): Promise<ArrayBuffer>`

Reads the entire encoded form into an ArrayBuffer. Requires a known content length.

##### `bytes(): Promise<Uint8Array>`

Reads the entire encoded form into a Uint8Array. Requires a known content length.

##### `values()` and `encode()`

Deprecated aliases for `parts()` and the async iterator, respectively.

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
