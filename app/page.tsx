import Link from "next/link";

export default function Home() {
    return (
        <main className="min-h-screen bg-gray-50 flex items-center justify-center px-6 py-12">
            <div className="w-full max-w-5xl">
                {/* Logo and heading */}
                <div className="text-center mb-12">

                    <h1 className="text-4xl sm:text-5xl font-bold text-gray-900">
                        Fitness Studio
                    </h1>

                    <p className="mt-4 text-lg text-gray-500">
                        Your fitness journey starts here.
                    </p>
                </div>

                {/* Login and Register */}
                <div className="grid gap-6 md:grid-cols-2">
                    {/* Login */}
                    <Link
                        href="/login"
                        className="group rounded-2xl bg-white border border-gray-200 p-8 shadow-sm transition hover:shadow-lg hover:-translate-y-1"
                    >

                        <h2 className="text-2xl font-semibold text-gray-900">
                            Login
                        </h2>

                        <p className="mt-3 text-gray-500">
                            Already have an account? Sign in to access your
                            personal fitness dashboard.
                        </p>

                        <div className="mt-8 flex items-center font-semibold text-blue-600">
                            Sign in
                            <span className="ml-2 transition group-hover:translate-x-1">
                                →
                            </span>
                        </div>
                    </Link>

                    {/* Register */}
                    <Link
                        href="/register"
                        className="group rounded-2xl bg-white border border-gray-200 p-8 shadow-sm transition hover:shadow-lg hover:-translate-y-1"
                    >

                        <h2 className="text-2xl font-semibold text-gray-900">
                            Register
                        </h2>

                        <p className="mt-3 text-gray-500">
                            New to Fitness Studio? Create an account and become
                            part of our fitness community.
                        </p>

                        <div className="mt-8 flex items-center font-semibold text-green-600">
                            Create account
                            <span className="ml-2 transition group-hover:translate-x-1">
                                →
                            </span>
                        </div>
                    </Link>
                </div>
            </div>
        </main>
    );
}
