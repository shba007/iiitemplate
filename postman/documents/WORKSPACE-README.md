# iii Template

HTTP routes and internal worker functions built on the iii engine.

## Quick start

1. Start one target and select its environment. Development and Stage share port `3111`, so run only one at a time.
2. Run `RESTful API` from Collections.

| Environment | Start with                                                  | `base_url`                                    |
| ----------- | ----------------------------------------------------------- | --------------------------------------------- |
| Development | `bun run dev`, `bun run dev:http`, and `bun run worker:dev` | `http://localhost:3111`                       |
| Stage       | `docker compose up -d --build`                              | `http://localhost:3111`                       |
| Production  | Cloud Docker deployment                                     | Placeholder in Git; never commit the real URL |

## What is here

| Item                   | Purpose                                                  |
| ---------------------- | -------------------------------------------------------- |
| Collection RESTful API | Runnable HTTP requests, tests, and response examples     |
| Spec RESTful API       | OpenAPI contract for the HTTP routes                     |
| Mock RESTful API       | Local stand-in for the HTTP API, generated from the spec |
| Dataset Math Add       | Inputs and expected results for `POST /math/add`         |

## Run without the app

```bash
postman mock run "./postman/mocks/restful-api"
```

The mock listens on `http://localhost:4500`. Send `x-mock-response-code: 400` to get the error response. Its answers are fixed, so do not run the dataset against it.

## Test many inputs

```bash
postman collection run "./postman/collections/RESTful API" \
  --environment "./postman/environments/Development.environment.yaml" \
  --iteration-data-dataset "./postman/datasets/math-add/math-add.dataset.yaml" \
  --iteration-data-view "All Cases"
```