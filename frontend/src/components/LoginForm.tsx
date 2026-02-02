"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Field,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authApi } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const formSchema = z.object({
	email: z.string().email({ message: "Invalid email address" }),
	password: z.string().min(1, { message: "Password is required" }),
});

export function LoginForm() {
	const router = useRouter();
	const { login } = useAuth();
	const [isLoading, setIsLoading] = React.useState(false);
	
	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			email: "",
			password: "",
		},
	});

	async function onSubmit(data: z.infer<typeof formSchema>) {
		setIsLoading(true);
		try {
			const response = await authApi.login(data.email, data.password);
			login(response.access_token);
			toast.success("Logged in successfully!");
			router.push("/");
		} catch (error) {
			toast.error("Login failed", {
				description: error instanceof Error ? error.message : "Invalid email or password.",
			});
		} finally {
			setIsLoading(false);
		}
	}

	return (
		<Card className="w-full sm:max-w-md">
			<CardHeader>
				<CardTitle>Sign In</CardTitle>
				<CardDescription>
					Enter your credentials to access your account.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					id="form-login"
					onSubmit={form.handleSubmit(onSubmit)}
				>
					<FieldGroup>
						<Controller
							name="email"
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor="form-login-email">E-mail</FieldLabel>
									<Input
										{...field}
										id="form-login-email"
										aria-invalid={fieldState.invalid}
										placeholder="Enter your email"
										autoComplete="email"
										type="email"
									/>
									{fieldState.invalid && (
										<FieldError errors={[fieldState.error]} />
									)}
								</Field>
							)}
						/>
						<Controller
							name="password"
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor="form-login-password">
										Password
									</FieldLabel>
									<Input
										{...field}
										aria-invalid={fieldState.invalid}
										id="form-login-password"
										placeholder="Enter your password"
										autoComplete="current-password"
										type="password"
									/>
									{fieldState.invalid && (
										<FieldError errors={[fieldState.error]} />
									)}
								</Field>
							)}
						/>
					</FieldGroup>
				</form>
			</CardContent>
			<CardFooter>
				<Field orientation="horizontal">
					<Button
						type="button"
						variant="outline"
						className="cursor-pointer"
						onClick={() => form.reset()}
					>
						Reset
					</Button>
					<Button
						type="submit"
						form="form-login"
						disabled={isLoading}
						className="cursor-pointer"
					>
						{isLoading ? "Signing in..." : "Sign In"}
					</Button>
				</Field>
			</CardFooter>
		</Card>
	);
}

