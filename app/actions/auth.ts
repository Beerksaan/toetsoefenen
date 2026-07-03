"use server";

// IMPORTS - DIT ZIJN DE FUNCTIES DIE JE NODIG HEBT
import { hash, compare } from "bcrypt"; // compare = wachtwoord controleren
import { redirect } from "next/navigation"; // redirect naar andere pagina
import { cookies } from "next/headers"; // cookies beheren
import { prisma } from "@/src/lib/prisma"; // database queries
import { createSession, deleteSession } from "@/app/lib/session"; // sessie management
// ✅ AANGEPAST: verifySession importeren (was getSession die bestaat niet)
import { verifySession } from "@/app/lib/dal";

export type FormState =
  | {
      error?: string;
    }
  | undefined;

export async function signup(state: FormState, formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const name = formData.get("name") as string;

  if (!email || !password || !name) {
    return { error: "Vul alle velden in" };
  }

  const userExists = await prisma.user.findUnique({
    where: { email },
  });

  if (userExists) {
    return { error: "Email is al in gebruik" };
  }

  const hashedPassword = await hash(password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
    },
  });

  await createSession(user.id, user.role);
  redirect("/");
}

export async function login(state: FormState, formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Vul alle velden in" };
  }

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    return { error: "Email of wachtwoord is onjuist" };
  }

  const passwordMatch = await compare(password, user.password);

  if (!passwordMatch) {
    return { error: "Email of wachtwoord is onjuist" };
  }

  await createSession(user.id, user.role);
  redirect("/");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}

// ✅ NIEUW: Server action voor account verwijderen (Story F)
// Dit maakt het mogelijk dat gebruikers hun account kunnen verwijderen
export async function deleteAccount(password: string) {
  // ✅ STAP 1: Sessie checken - verifySession() haalt de sessie op
  // Als je niet ingelogd bent, redirect het automatisch naar /login
  // Dus we hoeven geen check te doen, het redirect al automatisch
  const session = await verifySession();

  // ✅ STAP 2: User ophalen uit database met het userId van de sessie
  // BELANGRIJK: We gebruiken NOOIT het wachtwoord/userId uit het formulier!
  // We gebruiken ALLEEN wat in de sessie staat (dat vertrouwen we)
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
  });
  if (!user) {
    throw new Error("Gebruiker niet gevonden");
  }

  // ✅ STAP 3: Wachtwoord controleren met bcrypt.compare()
  // We vergelijken het wachtwoord van het formulier met het gehashte wachtwoord in de database
  // compare() geeft true/false terug
  const passwordMatch = await compare(password, user.password);
  if (!passwordMatch) {
    throw new Error("Wachtwoord is onjuist");
  }

  // ✅ STAP 4: User uit database verwijderen
  // Dit verwijdert ook automatisch alle reviews, enrollments etc. (cascade delete)
  await prisma.user.delete({
    where: { id: session.userId },
  });

  // ✅ STAP 5: Sessie-cookie verwijderen zodat je uitgelogd bent
  const cookieStore = await cookies();
  cookieStore.delete("session"); // Verwijdert de JWT token

  // ✅ STAP 6: Redirect naar login (je account is nu weg!)
  redirect("/login");
}