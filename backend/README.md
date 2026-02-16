# 📲 WhatsApp Portal Backend

A **NestJS-based backend service** powering the WhatsApp Campaign & Automation Platform.  
This system manages campaigns, bulk broadcasts, two-way conversations, chatbots, and integrates seamlessly with **Salesforce CRM**.

---

## 🚀 Tech Stack

- **[NestJS](https://nestjs.com/)** — Progressive Node.js framework
- **[Prisma](https://www.prisma.io/)** — Database ORM (MongoDB / MySQL support)
- **[Axios](https://www.npmjs.com/package/@nestjs/axios)** — HTTP client with DI & interceptors
- **[Playwright](https://playwright.dev/)** — End-to-End Testing Framework
- **[BullMQ](https://docs.bullmq.io/)** — Job queues for campaigns & schedulers
- **[Docker](https://www.docker.com/)** — Containerization
- **[PM2](https://pm2.keymetrics.io/)** — Production process manager
- **[AWS ECS](https://aws.amazon.com/ecs/)** — Deployment platform

---

## 📦 Installation

```bash


# install dependencies
npm install
# development
npm run start

# watch mode
npm run start:dev

# production
npm run start:prod

# run all tests
npx playwright test

# run tests in UI mode
npx playwright test --ui

# generate test report
npx playwright show-report

