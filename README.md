<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Angular frontend

The UI is branded as **Logo Portal**, using PrimeNG 21 components and a custom
Aura preset with red primary actions and grey surfaces. Theme tokens live in
`frontend/src/app/core/theme/logo-portal.preset.ts`.

Frontend structure:

```text
frontend/src/app/
  app.config.ts          # HTTP, router, and PrimeNG providers
  app.routes.ts          # Combines public and private route groups
  routes/
    public.routes.ts     # Login, invitation, and password recovery
    private.routes.ts    # Authenticated pages, protected by authGuard
  pages/
    auth/                # Public account forms and templates
    dashboard/           # Blank dashboard
    patients/            # Blank patients page
    profile/             # Read-only /api/user/@me form
    users/               # Admin user table, invitations, and account management
  shared/
    components/          # Header, footer, and right-side navigation
    layouts/             # Private page shell
  core/
    guards/              # Authentication and admin route guards
    interceptors/        # Central session-expiry handling
    models/              # Shared API types
    services/            # Auth, user, page-scoped admin API, and session state
    theme/               # Logo Portal design tokens
    utils/               # Shared error presentation
```

The admin Users page uses a PrimeNG table with name/email search and status
filtering. Its invitation dialog sends email and adds an invited row with a
copyable link. Row actions support role changes, deactivation/reactivation, and
permanent deletion; administrators cannot change or delete their own account.
Deactivation revokes sessions and blocks login. User Since is the registration
date (blank for invitations); Last active records authenticated requests, at most
once per minute. Accounts without recorded activity display a dash. Invitations
expire after seven days and are omitted from the table, with periodic cleanup.
Inviting an email again refreshes its existing invitation to seven days from now
and resends the same link.
Admin link lookup uses the invitation email (`GET /api/admin/invitations/:email/link`).

Apply database migrations when deploying this feature:
`npx prisma migrate deploy --config prisma7.config.ts`.

API responsibilities are split between root-provided `AuthService` (login,
registration, logout, and password recovery) and `UserService` (current-user
profile and shared read-only user state), available to all roles. `AdminService`
contains user-directory, invitation, role, status, and deletion calls. It has no
root provider: the admin-only Users page provides its own instance. Backend role
guards remain responsible for authorizing admin requests.

All Angular forms use typed reactive forms. Import `ReactiveFormsModule` in each
standalone component that renders a form and create controls with
`NonNullableFormBuilder`. Define validators in TypeScript, bind inputs with
`formControlName`, and keep form values in the form model. Do not introduce
`FormsModule`, `ngModel`, or `NgForm`. Disable controls for fields that do not
apply to the current flow so they do not block validation. Keep loading and API
feedback in signals, and reset form interaction state after successful submission.

Pages are lazy-loaded. New private pages belong under the guarded children in
`private.routes.ts`; public pages remain usable without a session. Backend guards
continue to enforce API permissions independently of frontend routing.

The shared header displays the current name (email if no name is set), role badge,
and a user menu for My profile, Log out, and Log out from everywhere. Reusable UI
components and cross-feature helpers belong under `shared/`; application-wide
authentication, HTTP infrastructure, and singleton state remain in `core/`.
The private layout places navigation on the right on desktop and above the page
on mobile. `/profile`, `/users`, and `/patients` support direct links and refresh.

The standalone Angular app lives in `frontend/` with its own dependencies and
TypeScript configuration. It supports sign in, invitation registration, password
recovery/reset, the current user's profile, logout, and admin invitations.

Install dependencies in both directories:

```bash
npm ci
npm run install:frontend
```

For development, run these in separate terminals:

```bash
npm run start:dev
npm run start:frontend
```

Open `http://127.0.0.1:4200`. Angular proxies `/api/**` to Nest at
`http://127.0.0.1:3000` (edit `frontend/proxy.conf.json` if the backend port changes).
Set `FRONTEND_URL=http://127.0.0.1:4200` in the backend environment for invitation
and password-reset links. Use `NODE_ENV=development` locally over HTTP.
By default, the mail transport writes messages to `var/mail`.

Set `S3_PATIENT_FILES_PREFIX` to the S3 key prefix for new patient documents.
It defaults to `patient-files`. Keep the prefix within the application's S3
permissions. Existing documents continue to use their stored keys.

Build the API and frontend independently:

- `npm run build` builds Nest into `dist/`. Start the API with `npm run start:prod`.
- `npm run build:frontend` builds Angular into `frontend/dist/portal/browser/`.
- `npm run build:all` runs both build commands.

Serve the Angular build from a frontend host that serves `index.html` for Angular
routes and forwards `/api/**` to Nest. Set `FRONTEND_URL` in the API environment to
the public Angular origin for invitation and password-reset links.

Angular uses relative `/api` URLs to keep session cookies same-origin. Tokens
stay out of browser storage. The frontend hides admin controls, while the backend
role guard enforces access. Registration requires an invitation ID from
`/invite/:invitationId`; password reset uses `/reset-password?token=...`.
The existing limit of five requests per 30 seconds can produce a retry message
during rapid manual testing. Repeated invitations refresh expiration and resend the existing link.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run NestJS and PostgreSQL with Docker Compose

From the repository root, create a local Compose environment file once. The command
generates a URL-safe database password and preserves any existing `.env.compose` file.

```bash
(umask 077; set -C; password=$(openssl rand -hex 32) &&
  printf 'DB_PASSWORD=%s\n' "$password" > .env.compose)
```

Set `FRONTEND_URL` in `.env.compose` if Angular runs at a different URL from
`http://localhost:4200`. The current Dockerfile builds the API. Start the frontend
separately using the Angular setup above. For patient file storage, set `AWS_REGION`,
`S3_PATIENT_FILES_BUCKET` and AWS credentials in the Compose environment. Set
`S3_PATIENT_FILES_PREFIX` to override the default object prefix.

To provision an administrator, put `NESTJS_SEED_ADMIN_EMAIL` and
`SEED_ADMIN_EMAIL` in the private `.env.compose.seed` file. The password
must be 16 to 255 characters. This command generates credentials for local use
and preserves any existing file.

```bash
(umask 077; set -C; suffix=$(openssl rand -hex 6) &&
  password=$(openssl rand -hex 32) &&
  printf 'SEED_ADMIN_EMAIL=local-admin-%s@example.invalid\SEED_ADMIN_PASSWORD=%s\n' \
    "$suffix" "$password" > .env.compose.seed)
```

Start the stack with one command. Run the same command after pulling new changes.

```bash
docker compose --env-file .env.compose up -d --build
```

Compose waits for PostgreSQL and applies pending migrations to `db:5432/nestjs`.
The one-off `seed` service then uses the API image to provision the configured
administrator. The API starts after both steps succeed. Whenever Compose runs
the seed service, including in `production`, a new email creates an administrator
even if the database already contains users. Seed skips the operation if both
credentials are absent or the email already belongs to a user. An existing
user keeps their password and role. Inspect the migration and seed status with
`docker compose --env-file .env.compose logs migrate seed`.

After seed creates the account, sign in on the Angular login page (by default
`http://localhost:4200/login`) using the credentials in `.env.compose.seed`.
Seed creates the account directly without an invitation or email. Save the
credentials in a password manager before removing the optional file. To also
clear its environment from the finished seed container, run
`docker compose --env-file .env.compose rm -f seed` after provisioning succeeds.

To run seed manually against the running, migrated Compose database, configure
`.env.compose.seed` and run the following. Build the image first when the seed code
has changed. Building the image leaves running services in place.

```bash
docker compose --env-file .env.compose build app
docker compose --env-file .env.compose run --rm --no-deps seed
```

Outside Compose, set the same two administrator variables in the environment,
configure `POSTGRESS_DB_URL`, apply migrations, and run
`npx prisma db seed --config prisma7.config.ts`.

Keep the same password when reusing the `postgres-data` volume.
PostgreSQL stays inside the Compose network. The API listens at
`http://127.0.0.1:3000` on the host. Set `NESTJS_HOST_PORT` in `.env.compose` if
that port is occupied. If you also use the Angular dev server, point its
`frontend/proxy.conf.json` target at the chosen port. Compose defaults to
development mode for cookies over local HTTP.

To stop the stack and keep the database volume, run
`docker compose --env-file .env.compose down`.

## Outgoing email with Amazon SES

The portal sends invitations and password-reset emails through the configured
mail transport. Set these variables in the backend environment or in
`.env.compose` when running with Compose.

```dotenv
MAIL_TRANSPORT=ses
MAIL_FROM=no-reply@example.com
SES_REGION=eu-north-1
```

- Replace `MAIL_FROM` with your verified sender address. A display name is optional,
  for example `MAIL_FROM="Portal <no-reply@example.com>"`.
- `SES_REGION` selects the region where the sender was verified. If omitted, it
  falls back to `AWS_REGION`. S3 continues to use `AWS_REGION`.
- `SES_AWS_PROFILE` optionally selects a local AWS profile for SES. For example,
  set `SES_AWS_PROFILE=default` if that profile has SES access and
  `npm run start:dev` uses `studio-s3-dev` for S3.
- Omitting `MAIL_TRANSPORT` or setting it to `file` writes messages to
  `var/mail` without AWS credentials.

The SES transport calls [SES API v2 SendEmail](https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html).
Before enabling it, complete these steps.

1. [Verify the sender address or domain](https://docs.aws.amazon.com/ses/latest/dg/creating-identities.html)
   in the selected region. Verifying one address works without access to domain DNS.
2. Grant the application's IAM principal [`ses:SendEmail` on the sender identity](https://docs.aws.amazon.com/ses/latest/dg/control-user-access.html).
   The [AWS SDK credential chain](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/setting-credentials-node.html)
   supports workload roles, local AWS profiles and temporary environment
   credentials. For a local IAM Identity Center profile, run
   `aws sso login --profile <profile>`, then set `SES_AWS_PROFILE` to that profile
   when it differs from the application's AWS profile. For local Compose, the app service can
   receive `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN`
   for a temporary session. Keep credentials out of version control.
3. While the account is in the [SES sandbox](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html),
   use a verified recipient or the SES mailbox simulator. Request production
   access in the same region before sending to unverified recipients.

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it
runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more
information.

If you are looking for a cloud-based platform to deploy your NestJS application, check
out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment
straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than
managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues
early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep
visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need
  optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding
  defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies
  so your team can react quickly.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observer](https://observer.nestjs.com). Distributed tracing, metrics,
  and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time
  using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our
  official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework)
  and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If
you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
