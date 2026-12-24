---
name: bitcot-frontend-data-layer
description: >
  Bitcot standards for GraphQL API calls and Redux Toolkit state management in Next.js 16 projects.
  Load this skill whenever touching the data layer — writing GraphQL queries or mutations,
  creating or editing Redux slices, actions, or the store, dispatching actions from components,
  calling APIs, handling async state, or setting up the store Provider.
  Trigger on: write GraphQL query, write GraphQL mutation, create Redux slice, create Redux action,
  dispatch action, call API, set up store, write action file, write reducer file,
  handle async data, graphql/index.ts, store.ts, auth-action, user-action, any file in
  src/graphql/ or src/store/ or src/stores/.
---

# Bitcot Data Layer Standards

Standards for GraphQL API implementation and Redux Toolkit state management.

---

## ⚠️ Redux vs Local State — When to Use Each

**Use Redux ONLY for:**
- Global shared state: auth (token, session, logged-in user), permissions, notifications
- State that must persist across multiple modules or page navigations
- Examples: `auth-reducer`, `notification-reducer`, `permission-reducer`

**Do NOT use Redux for:**
- Module-specific CRUD data (users list, policies list, claims list, etc.)
- Form state inside a single component or page
- Pagination state inside a listing component
- Any data that is only needed within one module

**For module CRUD operations** → call GraphQL action functions directly from the component or server action. Manage response state with `useState` inside the component. No Redux slice needed.

```ts
// ✅ Correct — direct call, no Redux
const handleSubmit = async () => {
  const res = await createUser({ variables: { input: form } });
  if (res?.createUser?.success) {
    // update local state or redirect
  }
};

// ❌ Wrong — don't dispatch to Redux for module-level CRUD
dispatch(createUserAction(form));
```

---

## 🧭 GraphQL API Implementation

### Folder Structure

```
src/graphql/
└── auth/
    ├── query.ts    # GraphQL queries (loginQuery, registerQuery)
    └── action.ts   # API calling functions (loginUser, registerUser)
└── index.ts        # graphqlClient, fetchGraphQLQuery, fetchGraphQLMutation
```

### `graphql/index.ts`

```ts
'use server';
import { GraphQLClient } from 'graphql-request';
import { cookies } from 'next/headers';
import { config } from '@/utils/config';
import { DocumentNode } from '@apollo/client';

export const graphqlClient = async () => {
  const token = (await cookies()).get('access_token')?.value;
  return new GraphQLClient(config.API_URL || '', {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  });
};

export const fetchGraphQLQuery = async <T, V extends Record<string, any>>(
  query: DocumentNode, variables?: V
): Promise<T | GQLError> => {
  try {
    return await (await graphqlClient()).request<T>(query, variables);
  } catch (err: any) {
    return err.response?.errors?.[0] ?? { message: err.message };
  }
};

export const fetchGraphQLMutation = async <T, V extends Record<string, any>>(
  mutation: DocumentNode, variables?: V
): Promise<T | GQLError> => {
  try {
    return await (await graphqlClient()).request<T>(mutation, variables);
  } catch (err: any) {
    return err.response?.errors?.[0] ?? { message: err.message };
  }
};
```

---

## 🧱 Redux Toolkit — State Management

### Folder Structure

```
src/store/
├── store.ts
├── actions/
│   ├── auth-action.ts
│   └── user-action.ts
└── reducers/
    ├── auth-reducer.ts
    └── user-reducer.ts
```

### Reducer (Slice) Pattern

- On successful login, immediately update cookies AND Redux state
- Read cookies at app entry point for session persistence

```ts
// auth-reducer.ts
export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    login: (state, action: PayloadAction<LoginRes>) => {
      Cookies.set('access_token', action.payload.access_token);
      Cookies.set('refresh_token', action.payload.refresh_token);
      Cookies.set('user', JSON.stringify(action.payload.user));
      state.token = action.payload.access_token;
      state.user = action.payload.user;
      state.refresh_token = action.payload.refresh_token;
    },
  }
});
```

### Action Pattern

Actions call GraphQL via `fetchGraphQLMutation` / `fetchGraphQLQuery`, then dispatch to reducer.

```ts
// auth-action.ts
export const login = (form: SignInInput) => async (dispatch: AppDispatch) => {
  try {
    const res = await signInAction({ variables: { input: form } });
    if (res?.signIn?.success) {
      const { accessToken, refreshToken, user, token } = res.signIn;
      dispatch(authReducer.login({
        access_token: accessToken,
        refresh_token: refreshToken,
        token,
        user: { ...user, role: user?.role?.toLowerCase() }
      }));
    }
    return res;
  } catch (err) {
    return { message: err as string, success: false };
  }
};
```

### Store Integration in Layout

```tsx
import { Provider } from 'react-redux';
import { store } from '@/store/store';

const Layout = ({ children }) => (
  <Provider store={store}>
    {children}
  </Provider>
);
```
