# Angular conventions

Follow the [project coding style](../AGENTS.md) for shared conventions.

## Components and state

- Give every Angular component its own kebab-case folder matching its file name, for example
  `components/task-column/task-column.component.ts`. Keep its template, styles, tests, and component-specific helpers in
  that folder. This also applies to components with inline templates or styles.
- A smart component owns application state at its level. It fetches data used only by that component in `ngOnInit`, so
  components under `@if` or `@defer (when ...)` start those requests only when Angular creates them. Use a parent or
  route resolver for data owned at that level.
- Reusable presentational components, such as buttons and inputs, receive data through inputs and emit user intent
  through outputs. They can hold local UI state, such as dialog visibility, selections, and form values. Keep service
  dependencies, authentication context, and business decisions in smart components. The backend enforces business
  restrictions.
- Keep feature-specific code next to its feature. Move code to `shared/` when multiple independent features reuse it.
  Use Angular guards, resolvers, interceptors, pipes, and directives for their respective responsibilities.
- Name request flags after the operation and subject, such as `loadingDocuments` and `documentsLoadFailed`. Name
  selections `selected<Entity>` in components, inputs, and bindings.
- Reload authoritative data after a successful mutation when this simplifies state management. Use a local update for a
  concrete UX or performance reason.

## Service ownership

- Keep a service inside its owning feature module while only that feature uses it. Colocate it with its component or
  page, or use the feature’s `services/` folder when several components or resolvers use it.
- Provide feature-only services on the owning component or route. When a resolver needs the service, provide it on that
  route or a common parent route.
- Move a service to `core/services/` only when code outside the owning feature also uses it. Multiple consumers within
  one feature and imports from tests do not count as cross-feature use. Update consumers and tests together when moving
  a service.

## Routes and layout

- Global class selectors may set margins and padding. Global tag selectors may set them only to zero. Put nonzero
  spacing for bare tags in the stylesheet of the component or layout that owns it.
- Give each resource one plural route prefix, such as `/patients`. Define feature routes in `{feature}.routes.ts` and
  export `{feature}Routes`. Register the prefix once at application level with `loadChildren`.
- Define the list route with `path: ''` and `pathMatch: 'full'`. Put routes like `new` before `:id`. Lazy-load routed
  pages with `loadComponent` and configure titles, guards, and resolvers on the relevant routes.
- Keep the list page at the feature root and each detail page under `pages/{resource}/`. Keep page-specific components
  in that page's `components/` directory and colocate its configuration and models.
- When changing routes, update links, programmatic navigation, resolver redirects, and imports together. Preserve
  guards, resolver data keys, and titles. Check for outdated references and run the frontend build.

## Actions and configuration

- Keep the action path easy to follow from component output through page handler and API service to the backend. Emit an
  explicit action and only the payload the parent lacks.
- Name actions after business operations. Keep separate API methods and use each resource's own identifier. For example,
  delete a user by ID and an invitation by email.
- Dispatch explicit business scenarios with a small handler. Let each scenario builder return its complete ordered list
  or object. Extract common construction when it improves readability.
- Keep static action metadata in a colocated typed configuration and event interfaces in a model file. Use computed
  signals for dialog presentation and pipes for display transformations.

## Angular and TypeScript

- Inject dependencies through the constructor in classes. Use `inject()` in functional guards, resolvers, and other
  functional Angular code. Place constructors after class properties and set up effects in dedicated methods.
- Group component properties by responsibility and add a short comment for each group. Move property initializers that
  span more than one line into named methods.
- Prefix interfaces with `I`, enums with `E`, and type aliases with `T`.
- Use typed reactive forms. Declare form interfaces in the component file and initialize controls, defaults, disabled
  states, and validators in a dedicated method.
- Keep templates to at most 150 lines. Use computed signals for derived state and pipes for formatting. Keep
  transformation methods and complex branching out of templates. Accessibility is not a separate project requirement.
- Add tests when requested.

## Entity forms

- Use `StandardFormDirective` on each reactive create or edit form. Add `appStandardForm` and
  `#formState="appStandardForm"` to the form, bind `[appFormBusy]` to the in-flight save state, and call
  the persistence handler from `(appValidSubmit)`. Bind the submit button's `[disabled]` to
  `formState.submitDisabled`. Dialog footer buttons outside the form use a native `button` with
  `type="submit"` and the matching `form` ID.
- Start forms pristine after loading their initial values, including create forms with prefilled defaults.
  Focusing and blurring a field leaves the form pristine. Mark user edits made through custom events
  or array operations dirty explicitly. Reset or mark the form pristine after a successful save
  when it stays open, and retain dirty state on failure.
- Keep the action enabled for dirty forms with validation errors. The shared directive marks all controls
  touched, highlights invalid fields, and focuses and scrolls to the first visible invalid field.
  Add `appFieldError` to each editable control. It highlights the control and inserts one localized message
  immediately after it when the control is invalid and touched or dirty. Keep the shared messages in
  `FIELD_ERROR_MESSAGES` and use the fallback for unknown errors.
- For custom fields without a form control directive, bind `[appFieldError]` to the reactive control on its
  visible container. Use `[appAdditionalErrors]` for cross-field errors and `[appFieldErrorKeys]` for
  field-specific wording. Keep form-wide and request errors in the feature's existing feedback area.
- Put required validators on the reactive controls and bind `[appRequiredLabel]` on labels, legends,
  or other visible field captions. Let the directive supply the only asterisk and keep label text
  in templates and translations free of required markers. Disable conditional controls when they
  do not apply.
- Reserve `appAllowPristineSubmit` for actions that do not require editing a form, such as a
  confirmation-only action or sign-in.
