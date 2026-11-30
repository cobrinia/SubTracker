# SubTracker — менеджер підписок і регулярних платежів

Лабораторна робота № 2 з дисципліни «Конструювання програмного забезпечення»,
варіант 10. Модуль доступу до даних SQL Server через **ADO.NET** (Microsoft.Data.SqlClient)
і **Entity Framework Core 10** (Code First, міграції, Database First / scaffolding).

Платформа: .NET 10 (net10.0), C# 14, EF Core 10.0.13, SQL Server Express LocalDB.

## Структура рішення

```
SubTracker/
├── .config/dotnet-tools.json      локальний інструмент dotnet-ef 10.0.13
├── SubTracker.slnx
├── docs/migrations.sql            ідемпотентний SQL-скрипт обох міграцій
├── scripts/                       допоміжні .cmd (скидання БД, прогін демо, scaffold)
└── src/
    ├── SubTracker.Domain/         сутності, enum-и, BillingCalculator — без залежностей
    ├── SubTracker.DB/             EF Core: DbContext, Fluent API, Migrations, seeding, сервіси, LINQ
    ├── SubTracker.AdoNet/         ADO.NET: CRUD, JOIN, GROUP BY, транзакція
    ├── SubTracker.Console/        точка входу: конфігурація, DI, меню демонстрації
    └── SubTracker.Scaffolded/     результат reverse engineering (dotnet ef dbcontext scaffold)
```

Залежності між проєктами: `Console → DB → Domain`, `Console → AdoNet → Domain`.
`Scaffolded` ні від кого не залежить і ніким не використовується.

## ER-модель

```mermaid
erDiagram
    Users ||--o{ PaymentMethods : "має (Cascade)"
    Users ||--o{ Subscriptions : "власник (Cascade)"
    Categories ||--o{ Subscriptions : "категорія (Restrict)"
    PaymentMethods ||--o{ Subscriptions : "оплачує (Restrict)"
    Subscriptions ||--o{ Payments : "історія (Cascade)"
    PaymentMethods ||--o{ Payments : "списано з (Restrict)"
    Subscriptions ||--o{ SubscriptionMembers : "учасники (Cascade)"
    Users ||--o{ SubscriptionMembers : "бере участь (Restrict)"

    Users {
        int Id PK
        nvarchar100 Name
        nvarchar256 Email UK
        datetime2 CreatedAt
    }
    Categories {
        int Id PK
        nvarchar50 Name UK
    }
    PaymentMethods {
        int Id PK
        int UserId FK
        varchar20 Type
        nvarchar100 Title
        char4 Last4
        date ExpiryDate
        datetime2 LastUsedAt
    }
    Subscriptions {
        int Id PK
        int OwnerId FK
        int CategoryId FK
        int PaymentMethodId FK
        nvarchar100 Name
        decimal Amount
        char3 Currency
        varchar20 Period
        date NextChargeDate
        date EndDate
        varchar20 Status
        int RemindDaysBefore
        rowversion RowVersion
        date TrialEndDate
    }
    Payments {
        int Id PK
        int SubscriptionId FK
        int PaymentMethodId FK
        datetime2 ChargedAt
        decimal Amount
        char3 Currency
        varchar20 Status
    }
    SubscriptionMembers {
        int SubscriptionId PK
        int UserId PK
        decimal SharePercent
        datetime2 JoinedAt
    }
```

6 таблиць, 8 зовнішніх ключів, зв'язок «багато-до-багатьох» Users ↔ Subscriptions через явну
сутність `SubscriptionMembers` зі складеним ключем. Унікальні обмеження: `Users.Email`, `Categories.Name`,
`(Subscriptions.OwnerId, Name)`. Concurrency token: `Subscriptions.RowVersion`.

## Запуск

1. Рядок підключення в user secrets проєкту `SubTracker.Console`
   (правий клік → Manage User Secrets):
   ```json
   { "ConnectionStrings": { "SubTrackerDb": "Server=(localdb)\\MSSQLLocalDB;Database=SubTrackerDb;Trusted_Connection=True;TrustServerCertificate=True" } }
   ```
2. Інструмент і база:
   ```
   dotnet tool restore
   dotnet ef database update --project src/SubTracker.DB --startup-project src/SubTracker.Console
   ```
   Міграції створюють схему, `HasData` заповнює Users і Categories, `UseSeeding` — решту таблиць.
3. Запуск: `SubTracker.Console` → F5. Меню з 13 пунктами демонстрації.

Скинути базу до початкового стану: `scripts\db-reset.cmd`.
Прогнати всі пункти меню автоматично з виводом у `logs\`: `scripts\demo-all.cmd`.

## Команди dotnet ef, які використовувались

```
dotnet ef migrations add InitialCreate --project src/SubTracker.DB --startup-project src/SubTracker.Console --output-dir Migrations
dotnet ef database update            --project src/SubTracker.DB --startup-project src/SubTracker.Console
dotnet ef migrations add AddTrialEndDateAndStatusIndex --project src/SubTracker.DB --startup-project src/SubTracker.Console
dotnet ef database update            --project src/SubTracker.DB --startup-project src/SubTracker.Console
dotnet ef migrations script --idempotent -o docs/migrations.sql --project src/SubTracker.DB --startup-project src/SubTracker.Console
dotnet ef dbcontext scaffold "Server=(localdb)\MSSQLLocalDB;Database=SubTrackerDb;Trusted_Connection=True;TrustServerCertificate=True" Microsoft.EntityFrameworkCore.SqlServer --project src/SubTracker.Scaffolded --startup-project src/SubTracker.Scaffolded --context ScaffoldedDbContext --context-dir . --output-dir Entities --namespace SubTracker.Scaffolded.Entities --context-namespace SubTracker.Scaffolded --no-onconfiguring --force
```

## Відповідність пунктам ходу роботи

| № | Вимога | Де реалізовано |
|---|---|---|
| 1 | ER-модель, ≥5 таблиць, ≥4 FK, 1:N, M:N, unique, concurrency token | `Domain/Entities`, схема вище |
| 2 | Code First, типи, довжини, precision, FK, delete behavior, індекси, перша міграція | `DB/Configurations`, `DB/Migrations/*_InitialCreate` |
| 3 | Тестові дані: HasData + UseSeeding/UseAsyncSeeding | `DB/Seeding`, `DB/SubTrackerDbOptions.cs` |
| 4 | ADO.NET CRUD двох пов'язаних сутностей, async, CancellationToken, параметри, SqlDataReader | `AdoNet/Repositories` |
| 5 | JOIN 4 таблиць + GROUP BY з COUNT/SUM/AVG/MAX/MIN | `AdoNet/Reports/ReportQueries.cs` |
| 6 | ADO.NET-транзакція на 3 таблиці, Commit і Rollback | `AdoNet/Transactions/ChargeTransactionService.cs` |
| 7 | DbContext + IEntityTypeConfiguration, composite key, unique index, свідомий DeleteBehavior | `DB/SubTrackerDbContext.cs`, `DB/Configurations` |
| 8 | EF CRUD 3 сутностей + бізнес-операція з entity graph у транзакції | `DB/Services` (`FamilyPlanService`) |
| 9 | ≥6 LINQ-запитів, AsNoTracking | `DB/Queries/SubscriptionQueries.cs` |
| 10 | Optimistic concurrency, DbUpdateConcurrencyException на двох DbContext | `Console/Demos/ConcurrencyDemo.cs` |
| 11 | Друга міграція, SQL-скрипт | `DB/Migrations/*_AddTrialEndDateAndStatusIndex`, `docs/migrations.sql` |
| 12 | Reverse engineering з `--no-onconfiguring` | `src/SubTracker.Scaffolded` |
| 13 | SQL через ToQueryString і логування, перевірка N+1 | `Console/Demos/SqlDiagnosticsDemo.cs` |
| 14 | Демонстрація | `Console/Demos/DemoMenu.cs` |

---

# Лабораторна робота № 3 — SubTracker API (ASP.NET Core Web API)

REST API поверх шарів `Domain` і `DB` з ЛР № 2. Автентифікація — OpenID Connect через локальний
**Keycloak** (JWT access token, Authorization Code + PKCE), авторизація — політики + resource-based
обробники, документація — OpenAPI + Scalar, тести — xUnit (WebApplicationFactory), Postman, k6.

```
src/SubTracker.Api/
├── Controllers/      Me, Categories, Subscriptions, PaymentMethods, Reports, Users, Diagnostics
├── Contracts/        DTO: окремо для читання / створення / оновлення, параметри сторінок і фільтрів
├── Mapping/          ApiMapper (Mapperly, source generator)
├── Services/         сервісний шар за інтерфейсами (ICategoryService, ISubscriptionService, …)
├── Security/         OIDC-налаштування, політики, обробники ресурсів, ICurrentUserService
├── Validation/       FluentValidation-валідатори + глобальний фільтр
├── Errors/           IExceptionHandler → ProblemDetails (RFC 9457)
└── Infrastructure/   OpenAPI, OutputCache, наповнення БД для навантаження
tests/SubTracker.Api.Tests/   інтеграційні тести API
keycloak/realm-subtracker.json   realm, ролі user/admin, клієнти, тестові користувачі
postman/                      колекція Postman
loadtests/                    сценарій k6 і результати «до / після»
```

## Запуск

1. `scripts\keycloak-start.cmd` — Keycloak на http://localhost:8080 (realm `subtracker`, імпорт з `keycloak/`).
   Користувачі: `oleksandr`, `maria`, `andriy` (роль user), `admin` (admin + user), пароль `Passw0rd!`.
2. Рядок підключення — у User Secrets (як у ЛР № 2), міграція `AddUserExternalId` застосовується під час старту в Development.
3. `dotnet run --project src/SubTracker.Api --launch-profile http` → http://localhost:5080/scalar
   (Authentication → OAuth2 → Authorize, клієнт `subtracker-client`, PKCE S256).
4. Тести: `dotnet test` (окрема БД `SubTrackerDb_Tests`).
5. Навантаження: `powershell -ExecutionPolicy Bypass -File scripts\loadtest.ps1` (потрібен k6, окрема БД `SubTrackerDb_Load`).

# Лабораторна робота № 4 — SubTracker.Front (Angular 22)

Клієнтський SPA для API з ЛР № 3: повний CRUD підписок, довідник категорій (admin), фільтри,
пошук, сортування, сторінки, календар списань. Angular 22.3 (standalone, zoneless), TypeScript 6,
RxJS 7.8, Vitest. Вхід через Keycloak за потоком Authorization Code + PKCE (без секретів у клієнті).

```
src/SubTracker.Front/src/app/
├── core/       api/ (DTO, ApiProblem, SubscriptionsApi, CatalogApi), auth/ (AuthService, guards),
│               http/ (authInterceptor), ui/ (Notifier)
├── shared/     components/ (StatusBadge, LoadState, ConfirmDialog), pipes/ (billingPeriod),
│               directives/ (appDueSoon)
└── features/   subscriptions/ (list, details, form, resolver, routes), calendar/, categories/,
                auth/ (login, callback), errors/ (404, 403)
```

## Запуск

1. Keycloak і API — як у ЛР № 3 (`scripts\keycloak-start.cmd`, `dotnet run --project src\SubTracker.Api --launch-profile http`).
   Для вже імпортованого realm додайте до клієнта `subtracker-client` redirect URI `http://localhost:4200/*`
   і web origin `http://localhost:4200` (в адмінці Keycloak) — у `keycloak/realm-subtracker.json` вони вже є.
2. `cd src\SubTracker.Front` → `npm install` → `npx ng serve` → http://localhost:4200
   (запити `/api` проксуються на http://localhost:5080, див. `src/proxy.conf.json`).
3. Тести: `npx ng test --watch=false` (17 тестів). Збірка: `npx ng build`.
4. Знімки екрана для звіту: `node scripts\lab4-screens.mjs user` і `... admin` (керує Microsoft Edge
   через DevTools Protocol; PNG у `logs\lab4-shots\`). Готові знімки — `docs/screenshots/lab4/`.
