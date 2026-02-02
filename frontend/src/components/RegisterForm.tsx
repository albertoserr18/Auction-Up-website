"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";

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
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authApi } from "@/lib/api";
import { useRouter } from "next/navigation";

const formSchema = z
	.object({
		name: z.string().min(2, { message: "Name must be at least 2 characters" }),
		email: z.string().email({ message: "Invalid email address" }),
		password: z
			.string()
			.min(8, { message: "Password must be at least 8 characters long" }),
		confirmPassword: z.string(),
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: "Passwords do not match",
		path: ["confirmPassword"],
	});

export function RegisterForm() {
	const router = useRouter();
	const [isLoading, setIsLoading] = React.useState(false);
	
	const form = useForm<z.infer<typeof formSchema>>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			name: "",
			email: "",
			password: "",
			confirmPassword: "",
		},
	});

	async function onSubmit(data: z.infer<typeof formSchema>) {
		setIsLoading(true);
		try {
			await authApi.register({
				name: data.name,
				email: data.email,
				password: data.password,
			});
			toast.success("Account created successfully!", {
				description: "You can now sign in with your credentials.",
			});
			router.push("/sign-in");
		} catch (error) {
			toast.error("Registration failed", {
				description: error instanceof Error ? error.message : "Please try again.",
			});
		} finally {
			setIsLoading(false);
		}
	}

	return (
		<Card className="w-full sm:max-w-md">
			<CardHeader>
				<CardTitle>Register</CardTitle>
				<CardDescription>
					Create an account to get started with our services.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					id="form-register"
					onSubmit={form.handleSubmit(onSubmit)}
				>
					<FieldGroup>
						<Controller
							name="name"
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor="form-register-name">Name</FieldLabel>
									<Input
										{...field}
										id="form-register-name"
										aria-invalid={fieldState.invalid}
										placeholder="Enter your name"
										autoComplete="name"
									/>
									{fieldState.invalid && (
										<FieldError errors={[fieldState.error]} />
									)}
								</Field>
							)}
						/>
						<Controller
							name="email"
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor="form-register-email">E-mail</FieldLabel>
									<Input
										{...field}
										id="form-register-email"
										aria-invalid={fieldState.invalid}
										placeholder="Enter your email"
										autoComplete="off"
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
									<FieldLabel htmlFor="form-register-password">
										Password
									</FieldLabel>
									<Input
										{...field}
										aria-invalid={fieldState.invalid}
										id="form-register-password"
										placeholder="Enter your password"
										autoComplete="off"
										type="password"
									/>

									<FieldDescription>
										Must be at least 8 characters long.
									</FieldDescription>
									{fieldState.invalid && (
										<FieldError errors={[fieldState.error]} />
									)}
								</Field>
							)}
						/>
						<Controller
							name="confirmPassword"
							control={form.control}
							render={({ field, fieldState }) => (
								<Field data-invalid={fieldState.invalid}>
									<FieldLabel htmlFor="form-register-confirm-password">
										Confirm Password
									</FieldLabel>
									<Input
										{...field}
										aria-invalid={fieldState.invalid}
										id="form-register-confirm-password"
										placeholder="Confirm your password"
										autoComplete="off"
										type="password"
									/>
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
						onClick={() => form.reset()}
					>
						Reset
					</Button>
					<Button
						type="submit"
						form="form-register"
						disabled={isLoading}
					>
						{isLoading ? "Creating Account..." : "Create Account"}
					</Button>
				</Field>
			</CardFooter>
		</Card>
	);
}
