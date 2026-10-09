
# Backend Agent Instructions

## 1. Understand Before Coding
- Inspect the existing Express application and database models.
- Identify API routes, middleware, controllers, services, and validation.
- Understand existing authentication and authorization mechanisms.
- Review current API contracts before changing request or response formats.
- Explain the implementation plan and risks for significant changes.

## 2. Suggested Architecture
Follow the existing architecture where possible.

src/
  config/
  routes/
  controllers/
  services/
  models/
  middleware/
  validators/
  utils/
  app.js
  server.js

Responsibilities:
- config: environment and external-service configuration.
- routes: HTTP route definitions.
- controllers: HTTP request and response handling.
- services: business logic.
- models: Mongoose schemas and database access.
- middleware: authentication, authorization, validation, and error handling.
- validators: request validation schemas.
- utils: reusable helper functions.

Do not add unnecessary abstraction layers to a small application.

## 3. API Design
- Use appropriate HTTP methods and status codes.
- Keep endpoint naming and response formats consistent.
- Validate route parameters, query parameters, and request bodies.
- Return predictable JSON responses.
- Use 201 for successfully created resources when appropriate.
- Use 400 for malformed or invalid requests.
- Use 401 for missing or invalid authentication.
- Use 403 for authenticated users without permission.
- Use 404 for missing resources.
- Use 409 for relevant resource conflicts.
- Use 500 for unexpected server errors.
- Do not expose internal stack traces in production responses.
- Maintain compatibility with existing clients where practical.

## 4. Request Validation
- Validate all untrusted client input on the server.
- Use the project's existing validation library when available.
- Validate types, lengths, formats, ranges, and required fields.
- Reject unexpected or disallowed fields where appropriate.
- Normalize input only when doing so is consistent with the data model.
- Do not rely on frontend validation.
- Return useful validation errors without leaking sensitive information.

## 5. MongoDB and Mongoose
- Use Mongoose models consistently with the existing project.
- Define appropriate schema types, validation, defaults, and constraints.
- Use unique indexes when uniqueness must be enforced.
- Handle duplicate-key and validation errors explicitly.
- Use lean queries for read-only operations when appropriate.
- Select only the fields needed for a response.
- Add indexes based on query patterns and performance needs.
- Paginate large result sets.
- Avoid N+1 query patterns and unnecessary database round trips.
- Use transactions when multiple related writes must be atomic and the deployment supports them.
- Never delete or overwrite production data without explicit authorization.

## 6. Authentication
- Follow the application's existing authentication strategy.
- Hash passwords using an appropriate password-hashing algorithm and library.
- Never store plaintext passwords.
- Verify credentials securely and avoid leaking whether an account exists.
- Use established libraries for session or token handling.
- Validate token signatures, expiry, and relevant claims.
- Configure cookie security flags appropriately when using cookies.
- Apply CSRF protections where required by the chosen authentication architecture.
- Implement logout, session expiry, and revocation where applicable.
- Never invent a custom cryptographic algorithm.

## 7. Authorization
- Authentication answers: Who is the user?
- Authorization answers: What is the user allowed to do?
- Enforce permissions on the server for every protected operation.
- Verify resource ownership before reading or modifying user-specific records.
- Do not trust user IDs, roles, or permissions supplied by the client.
- Apply role-based or permission-based access control consistently.
- Prevent users from accessing another user's private data.
- Test unauthorized access and cross-user resource access.

## 8. Security
- Store secrets in environment variables or an appropriate secret manager.
- Validate environment configuration at application startup.
- Never commit .env files containing real secrets.
- Use Helmet and appropriate CORS configuration.
- Configure rate limits for sensitive or abuse-prone endpoints.
- Protect login and password-reset flows against abuse.
- Use safe database query patterns and avoid injection vulnerabilities.
- Restrict request body sizes and file upload limits.
- Validate uploaded file types and content; do not trust filenames or MIME types alone.
- Avoid open redirects, unsafe URL fetching, and path traversal.
- Redact passwords, tokens, and sensitive personal information from logs.
- Do not disable security controls to fix unrelated problems.

## 9. Business Logic and Error Handling
- Keep business logic out of route definitions when it becomes complex.
- Avoid duplicated business rules across controllers.
- Use centralized error-handling middleware.
- Pass errors through the application's established error-handling mechanism.
- Handle rejected asynchronous operations correctly.
- Distinguish expected application errors from unexpected failures.
- Avoid swallowing exceptions.
- Ensure failed operations do not leave inconsistent data.
- Return safe, actionable client errors without revealing implementation details.

## 10. Environment and Configuration
- Keep development, test, and production configuration separate.
- Use .env.example with placeholder values only.
- Validate required environment variables at startup.
- Never expose backend secrets through API responses.
- Configure production logging and error handling appropriately.
- Use the existing package manager and lockfile.
- Do not modify dependency versions without justification.

## 11. Logging and Monitoring
- Use structured logs where practical.
- Record meaningful application errors and operational events.
- Avoid logging passwords, tokens, secrets, or unnecessary personal data.
- Do not return internal stack traces to clients in production.
- Make critical failures observable without exposing private information.

## 12. Backend Testing
- Test successful API requests and invalid requests.
- Test authentication and authorization.
- Test missing resources and duplicate records.
- Test validation failures and database errors.
- Test ownership and role restrictions.
- Test pagination and filtering when applicable.
- Use isolated test data and a safe test database.
- Never run destructive tests against production data.
- Run available automated tests and report the actual results.

## 13. Backend Completion Checklist
Before finishing:
- [ ] API behavior matches the requirements.
- [ ] Inputs are validated on the server.
- [ ] Authentication and authorization are enforced.
- [ ] Database constraints and error cases are handled.
- [ ] Sensitive data is protected.
- [ ] Status codes and responses are consistent.
- [ ] Relevant tests have been run.
- [ ] Existing API consumers are considered.
- [ ] Configuration and documentation are updated.
- [ ] Remaining risks and limitations are reported.