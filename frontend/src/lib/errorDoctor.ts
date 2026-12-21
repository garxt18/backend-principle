/**
 * "It is broken, where do I look?" - reads a pasted error or stack trace, finds the lines that belong to this project
 * and explains the best-known messages. Runs completely in the browser; the pasted text is never sent anywhere.
 */
export interface Place { path: string; line: number | null; text: string }
export interface Diagnosis { title: string; meaning: string; steps: string[] }
export interface Report { places: Place[]; causes: string[]; diagnoses: Diagnosis[] }

interface Rule extends Diagnosis { find: RegExp }

const RULES: Rule[] = [
  { find: /NullPointerException|Cannot invoke ".*" because/, title: 'Something is null (empty) that should not be', meaning: 'The code called a method on a thing that was never set.', steps: ['Read the part after “because”: Java names the variable that is null.', 'Ask where that variable gets its value: a missing database row, a missing request field, or an object you created yourself with “new” instead of letting Spring inject it.', 'Fix the cause, or answer clearly when the value is missing (for example with orElseThrow).'] },
  { find: /Port \d+ was already in use|EADDRINUSE|address already in use/i, title: 'The port is taken', meaning: 'Another program, usually an older copy of your app, is already listening there.', steps: ['Stop the other copy (check your other terminals and the IDE).', 'Or start on another port: server.port in application.yml, or PORT for Node.'] },
  { find: /Connection to .* refused|ECONNREFUSED|Connection refused/i, title: 'Nobody answers at that address', meaning: 'The program you want to reach, often the database, is not running or runs on another port.', steps: ['Start the database (for example: docker compose up -d).', 'Compare host and port in the settings with the running one.'] },
  { find: /password authentication failed|Access denied for user/i, title: 'The database does not accept the password', meaning: 'It was reached, but user or password do not match.', steps: ['Compare the user and password in your settings or environment variables with those the database was created with.', 'A database in Docker keeps its first password. Changing the setting later does not change it.'] },
  { find: /required a bean of type|NoSuchBeanDefinitionException/, title: 'Spring cannot find a class it should hand over', meaning: 'A constructor asks for a type and Spring has no object of it.', steps: ['Is the class marked with @Service, @Repository, @Component, or created in a @Configuration class?', 'Does it live in the same package as the main class, or below it?', 'For a repository: does it extend JpaRepository?'] },
  { find: /circular reference|BeanCurrentlyInCreationException|form a cycle/, title: 'Two classes need each other first', meaning: 'A needs B to be created and B needs A, so Spring cannot start with either.', steps: ['Find the two classes in the message.', 'Move the part both need into a third class.'] },
  { find: /LazyInitializationException|could not initialize proxy/, title: 'Related data was read too late', meaning: 'Hibernate loads related rows only when you touch them, and by then the database session was closed.', steps: ['Do the reading inside a @Transactional service method.', 'Or load both at once with “join fetch” or @EntityGraph.', 'Return a DTO, not the entity.'] },
  { find: /Schema-validation|missing (?:column|table)|column .* does not exist|relation .* does not exist|no such (?:table|column)/i, title: 'Code and tables do not match', meaning: 'The code expects a table or column that the database does not have.', steps: ['Compare the name in the entity or query with the SQL script.', 'Add a new migration file for the missing part. Do not edit one that already ran.', 'Check that the migrations really run against this database.'] },
  { find: /Migration checksum mismatch|FlywayValidateException|Validate failed/, title: 'An old migration was changed', meaning: 'Flyway remembers each script. One that already ran looks different now.', steps: ['Undo the change to the old script and put it into a new one with the next number.', 'Only on your own computer: you may also delete the database and start again.'] },
  { find: /DataIntegrityViolationException|violates .* constraint|duplicate key value|Unique constraint failed/i, title: 'The database refused a row', meaning: 'A rule of the table was broken: a value is already there, is missing, or points at nothing.', steps: ['Read the name of the constraint: it tells you the table and column.', 'Check for this case before saving, and answer with a clear message (409 or 400).'] },
  { find: /HttpMessageNotReadableException|JSON parse error|Unexpected token .* in JSON|is not valid JSON/i, title: 'The text is not the expected JSON', meaning: 'Sender and receiver do not agree about the format. Often an HTML error page arrives where JSON was expected.', steps: ['Look at the raw request or answer in the browser: F12 → Network.', 'Check quotes, commas and the Content-Type header.'] },
  { find: /MethodArgumentNotValidException|ConstraintViolationException/, title: 'The form was not filled in correctly', meaning: 'A validation rule such as @NotBlank said no.', steps: ['The message names the field.', 'Send the field, or loosen the rule in the DTO if it is wrong.'] },
  { find: /HttpRequestMethodNotSupportedException|Method Not Allowed|status:? 405/i, title: 'Right address, wrong verb', meaning: 'For example GET was sent, but only POST is answered there.', steps: ['Compare the verb in the request with the mapping above the controller method.'] },
  { find: /blocked by CORS policy|No 'Access-Control-Allow-Origin'/, title: 'The browser blocked the answer (CORS)', meaning: 'Page and server have different addresses, and the server did not allow this page.', steps: ['Allow the exact address of the page in the CORS settings of the server.', 'While developing you can also use the proxy of Vite or Next.js, so both share one address.'] },
  { find: /JwtException|ExpiredJwtException|jwt expired|invalid signature/i, title: 'The login pass is not valid', meaning: 'The token has expired, or it was signed with another secret.', steps: ['Log out and in again.', 'Did the secret in the settings change? Then all old tokens stop working.'] },
  { find: /Cannot read propert(?:y|ies) of (?:undefined|null)|(?:undefined|null) is not an object/, title: 'Something is undefined that should not be', meaning: 'The code read a field of a thing that does not exist (yet).', steps: ['The message names the field. Look at what stands before the dot.', 'Data from the server arrives later: show “loading” until it is there.', 'Compare the field names with the real answer in F12 → Network.'] },
  { find: /is not a function/, title: 'That thing is not a function', meaning: 'You put () behind something else, often because of a wrong import.', steps: ['Check the import: with braces for a named export, without for the default one.', 'Print it with console.log to see what it really is.'] },
  { find: /Cannot find module|Module not found|Failed to resolve import/, title: 'An import leads nowhere', meaning: 'The file or package is not where the import says.', steps: ['A package? Run npm install, and check that it is in package.json.', 'Your own file? Compare path and capital letters. Linux servers care about them, Windows does not.'] },
  { find: /package [\w.]+ does not exist|cannot find symbol/, title: 'Java does not know this name', meaning: 'A class, method or variable is misspelled, not imported, or its library is missing.', steps: ['Check the spelling and the import line.', 'Is the library in pom.xml or build.gradle? Reload the project in the IDE.'] },
  { find: /incompatible types|TS2322|TS2345|is not assignable to/, title: 'The types do not fit', meaning: 'A value of one kind was put where another kind is expected.', steps: ['Read it as: “you gave me X, I need Y”.', 'Change the value, or the type if the type is wrong. Do not hide it with “any”.'] },
  { find: /TS2339|TS2551|Property '.*' does not exist on type/, title: 'TypeScript does not know this field', meaning: 'The field is misspelled, or the type does not list it.', steps: ['Look at the type in the message and compare the spelling.', 'If the field is real, add it to the type.'] },
  { find: /Hydration failed|did not match.*server|Text content does not match/i, title: 'Server and browser drew different things', meaning: 'The first picture came from the server, and React drew another one in the browser.', steps: ['Look for things that differ each time: dates, random numbers, window or localStorage.', 'Move them into useEffect.'] },
  { find: /Rendered (?:more|fewer) hooks|Invalid hook call/, title: 'A React hook in the wrong place', meaning: 'Hooks must run in the same order each time.', steps: ['Do not call useState or useEffect inside if, loops or after an early return.'] },
  { find: /Too many re-renders|Maximum update depth exceeded/, title: 'The component redraws itself forever', meaning: 'Drawing changes the state, which draws again, and so on.', steps: ['onClick={save()} runs at once. Write onClick={() => save()}.', 'Check the dependency list of useEffect.'] },
  { find: /OutOfMemoryError|heap out of memory/i, title: 'The memory is full', meaning: 'Too much was loaded at once, or things are kept forever.', steps: ['Look for a query that loads a whole table, and use pages.', 'Look for a list or map that only ever grows.'] },
  { find: /StackOverflowError|Maximum call stack size exceeded/, title: 'A method calls itself without end', meaning: 'Each call waits for the next one until the space is used up.', steps: ['The repeating lines of the trace show the circle.', 'With JPA it is often JSON or toString() going from parent to child and back. Return a DTO.'] },
  { find: /UnsupportedClassVersionError|invalid target release|release version \d+ not supported/, title: 'Wrong Java version', meaning: 'The code was built for a newer Java than the one that runs it.', steps: ['Compare java -version with the version in pom.xml.', 'Set the right JDK in the IDE and in JAVA_HOME.'] },
];

const NOT_OURS = /node_modules|\/(?:java|jdk|sun|org\/springframework|org\/apache|org\/hibernate)\//;

/** @param files every path of the project, with / as separator */
export function diagnose(text: string, files: string[]): Report {
  const places: Place[] = [];
  const add = (path: string | undefined, line: string | undefined, source: string) => {
    if (!path) return;
    const n = line ? Number(line) : null;
    if (!places.some((p) => p.path === path && p.line === n)) places.push({ path, line: n, text: source.trim().slice(0, 200) });
  };
  for (const raw of text.split(/\r?\n/).slice(0, 3000)) {
    const line = raw.replaceAll('\\', '/');
    // Java: at com.shop.order.OrderService.pay(OrderService.java:42)
    const java = /\bat (?:[\w.-]+\/)*([\w.$]+)\.[\w$<>]+\((\w+\.(?:java|kt)):(\d+)\)/.exec(line);
    if (java) {
      const folder = java[1]!.split('.').slice(0, -1).join('/');
      add(files.find((f) => f.endsWith(`${folder ? `${folder}/` : ''}${java[2]}`)), java[3], raw);
      continue;
    }
    // Anything that names a file with a line: src/a.ts:12:3 · src/a.ts(12,3) · A.java:[12,3]
    for (const m of line.matchAll(/([\w@.()[\]/-]*[\w)\]-]\.(?:java|kt|tsx?|jsx?|mjs|cjs|vue|svelte|sql|ya?ml|properties|xml|css))(?::\[?|\()(\d+)/g)) {
      if (NOT_OURS.test(m[1]!)) continue;
      add(findFile(m[1]!, files), m[2], raw);
    }
  }
  const causes = [...text.matchAll(/^\s*(?:Caused by: |Error: |(?:Uncaught )?\w*(?:Error|Exception): )(.+)$/gm)].map((m) => m[0].trim().slice(0, 300));
  return {
    places: places.slice(0, 12),
    causes: [...new Set(causes)].slice(-3).reverse(), // the last one is the real reason
    diagnoses: RULES.filter((r) => r.find.test(text)).slice(0, 4),
  };
}

/** The project file with the longest matching end: "/app/src/lib/api.ts" finds "frontend/src/lib/api.ts". */
function findFile(path: string, files: string[]): string | undefined {
  const parts = path.replace(/^[(.]*\//, '').replace(/^webpack-internal:.*?\/\.\//, '').split('/').filter((p) => p !== '.' && p !== '..');
  for (let i = 0; i < parts.length; i++) {
    const end = parts.slice(i).join('/');
    const hits = files.filter((f) => f === end || f.endsWith(`/${end}`));
    if (hits.length === 1 || (hits.length > 1 && i < parts.length - 1)) return hits[0];
  }
  return undefined; // unknown, or a bare name such as page.tsx that many folders have
}
