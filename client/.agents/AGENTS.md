
# Frontend Agent Instructions

## 1. Understand Before Coding
- Read the existing React application structure before changing code.
- Identify the routing system, styling approach, state management, and API client.
- Reuse established patterns and components.
- Explain the proposed approach before impleme      nting significant features.
- Check how the new feature affects existing pages and user journeys.

## 2. React Architecture
- Use functional components and React hooks.
- Keep components focused on a clear responsibility.
- Separate reusable UI, page components, API services, and custom hooks.
- Avoid unnecessarily large components.
- Extract repeated logic into custom hooks or utility functions when appropriate.
- Use stable keys when rendering lists.
- Clean up subscriptions, event listeners, and effects when necessary.
- Avoid unnecessary effects and derived state.
- Do not manipulate the DOM directly when React state or refs are appropriate.

## 3. Suggested Structure
Follow the existing structure if one is already established.

src/
  components/
  pages/
  layouts/
  hooks/
  services/
  context/
  utils/
  assets/
  styles/
  App.jsx
  main.jsx

- components: reusable UI components.
- pages: route-level screens.
- layouts: shared page layouts.
- hooks: reusable React hooks.
- services: API calls and external integrations.
- context: shared state when React Context is appropriate.
- utils: pure helper functions.
- assets: images, icons, and other static assets.

Do not create every folder automatically. Add folders when they are useful.

## 4. UI/UX Quality
- Build interfaces that are clear, consistent, and easy to use.
- Follow the existing design system and visual language.
- Use consistent spacing, typography, colors, borders, and button styles.
- Prefer reusable design tokens over repeated hardcoded values.
- Support mobile, tablet, and desktop layouts.
- Avoid horizontal overflow and broken layouts.
- Use appropriate loading, empty, success, and error states.
- Provide clear feedback after user actions.
- Use confirmation dialogs for destructive or irreversible actions.
- Avoid unnecessary animations and visual clutter.
- Never sacrifice usability for decorative effects.

## 5. Accessibility
- Use semantic HTML elements.
- Provide labels for form inputs.
- Ensure buttons and links have meaningful accessible names.
- Support keyboard navigation and visible focus indicators.
- Provide appropriate alternative text for informative images.
- Do not communicate important information through color alone.
- Maintain readable text and sufficient contrast.
- Use accessible dialogs and menus.

## 6. Forms and Validation
- Validate required fields and input formats.
- Display clear, field-specific validation messages.
- Preserve user input when safe after a failed submission.
- Prevent accidental duplicate submissions.
- Disable or indicate loading states appropriately.
- Treat client-side validation as a usability feature, not a security boundary.
- Handle server validation errors and display understandable messages.

## 7. API Integration
- Keep HTTP requests in a shared API client or service modules.
- Use the existing backend API contracts.
- Do not hardcode API URLs throughout components.
- Configure the backend base URL through the appropriate environment variable.
- Handle loading, success, empty, and error states.
- Handle expired sessions and unauthorized responses appropriately.
- Do not expose secrets in frontend environment variables.
- Avoid duplicate requests and unnecessary network calls.
- Cancel or ignore stale requests when appropriate.
- Never assume a request succeeded before receiving confirmation.

## 8. State Management
- Use local component state for local UI behavior.
- Use Context or the existing state-management library for genuinely shared state.
- Avoid introducing Redux or another library without a justified need.
- Keep server data separate from unrelated UI state when practical.
- Avoid duplicated state that can be derived from existing values.
- Prevent stale state and race conditions.
- Do not store sensitive credentials in localStorage.
- Follow the application's established authentication strategy.

## 9. Security
- Do not render untrusted HTML using dangerouslySetInnerHTML.
- If HTML rendering is required, use a vetted sanitization approach.
- Do not place secrets or private keys in frontend code.
- Do not trust client-side roles or permissions.
- The backend must enforce all authorization rules.
- Avoid exposing sensitive data in browser logs, URLs, and error messages.

## 10. Performance
- Avoid unnecessary re-renders and expensive computations.
- Use memoization only when it provides a measurable or clear benefit.
- Lazy-load suitable routes or large components when useful.
- Optimize images and avoid unnecessarily large assets.
- Use pagination or virtualization for large lists when appropriate.
- Clean up effects and prevent memory leaks.
- Do not optimize prematurely at the cost of readability.

## 11. Frontend Testing
- Test important user flows and component behavior.
- Test form validation and API failure states.
- Verify responsive behavior on relevant screen sizes.
- Test loading, empty, and error states.
- Check keyboard accessibility for important interactions.
- Run available lint, test, and build commands.
- Never hide errors just to obtain a successful build.

## 12. Frontend Completion Checklist
Before finishing:
- [ ] UI matches the requested behavior.
- [ ] Existing design conventions are respected.
- [ ] Responsive layouts are checked.
- [ ] Loading and error states are implemented.
- [ ] Forms and API interactions are handled.
- [ ] Accessibility basics are covered.
- [ ] No unintended console errors remain.
- [ ] Relevant tests and builds are checked.
- [ ] Modified files and remaining issues are reported.