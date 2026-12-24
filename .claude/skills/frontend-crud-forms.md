---
name: bitcot-frontend-crud-forms
description: >
  Bitcot standards for CRUD listing pages, form handling, and validation in Next.js 16 projects.
  Load this skill whenever building a listing page, a create/edit form, handling form state,
  validating inputs, paginating data, or wiring a form submit to a Redux action or API call.
  This skill works together with bitcot-frontend-data-layer when forms dispatch Redux actions
  or call GraphQL — both skills will load simultaneously for those tasks.
  Trigger on: build listing page, create form, edit form, handle form submit, add pagination,
  add search to list, add validation, build CRUD page, wire form to API, wire form to Redux,
  create page.tsx with data fetch, build table with filters, add SimpleReactValidator.
---

# Bitcot CRUD & Form Standards

Standards for listing pages, form handling, and validation. When a form dispatches a Redux action
or calls a GraphQL API, also refer to **bitcot-frontend-data-layer** skill (loads automatically).

---

## 📋 CRUD Listing Page Pattern

When any API needs to be called on page load, refresh, or render, follow this exact pattern:

### 1. Async Server Component (`app/.../page.tsx`)

The page file MUST always be an `async` server component. Its ONLY responsibilities:
- Define `defaultPagination`
- Call the API
- Return the client component with props

```tsx
// app/users/page.tsx
const defaultPagination = {
  page: 1,
  limit: 10,
  search: ""
  // Add more params based on API requirements: sort, sort_by, status, date, etc.
}

const UsersPage = async () => {
  const res = await fetchUsers(defaultPagination);

  return (
    <UsersList
      users={res.users}
      totalCount={res.totalCount}
      defaultPagination={defaultPagination}
    />
  );
};

export default UsersPage;
```

### 2. Client Component (`/components/.../list.tsx`)

Always created inside `/components` folder. Receives `list`, `totalCount`, and `defaultPagination` as props. Initializes exactly **3 `useState`s**:

- `pagination` → initialized with `defaultPagination` prop
- `[listName]` → name matches the data type (e.g. `users`, `properties`), initialized with list prop
- `count` → initialized with `totalCount`, used to handle pagination number

```tsx
// components/users/users-list.tsx
"use client"

const UsersList = ({ users, totalCount, defaultPagination }) => {
  const [pagination, setPagination] = useState(defaultPagination);
  const [users, setUsers] = useState(users);
  const [count, setCount] = useState(totalCount);
  // ...
};

export default UsersList;
```

### 3. `defaultPagination` Rules

Params are **driven by what the API accepts** — no more, no less.

```ts
// Base minimum
const defaultPagination = { page: 1, limit: 10, search: "" }

// Extended based on API
const defaultPagination = {
  page: 1, limit: 10, search: "",
  sort: "asc", sort_by: "created_at", status: "", date: ""
}
```

---

## 💻 Form Handling Pattern

### Step 1: Define `defaultForm`

Use API payload fields as the shape. Name the variable after the form.

```ts
const defaultForm: LoginPayloadT = { email: "", password: "" };
const [form, setForm] = useState(defaultForm);
```

### Step 2: `handleChange` Rules

- **Flat form** → one standard `handleChange`
- **Nested object in form** → create a **separate `handleChange` per nesting level** (NOT per key)

```ts
// Flat form - single handleChange
const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  setForm({ ...form, [e.target.name]: e.target.value });
};
```

```ts
// Nested form - one handleChange per level
const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  setForm({ ...form, [e.target.name]: e.target.value });
};

const handleAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  setForm({ ...form, address: { ...form.address, [e.target.name]: e.target.value } });
};
```

### Step 3: `handleSubmit`

- Validate using `SimpleReactValidator` before submitting
- Dispatch Redux action or call GraphQL API only after validation passes
- See **bitcot-frontend-data-layer** for how to write the action/API call

```ts
const handleSubmit = (e: React.FormEvent) => {
  e.preventDefault();
  if (simpleValidator.current.allValid()) {
    dispatch(login(form));   // Redux action from data-layer skill
  } else {
    simpleValidator.current.showMessages();
  }
};
```

---

## ✅ Validation — Simple React Validator ONLY

Always use `simple-react-validator`. No other validation library.

```ts
import SimpleReactValidator from "simple-react-validator";
const simpleValidator = useRef(new SimpleReactValidator());

// In JSX
{simpleValidator.current.message("email", form.email, "required|email")}
{simpleValidator.current.message("name", form.name, "required")}
```
