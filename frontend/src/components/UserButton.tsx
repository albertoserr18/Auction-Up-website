"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { User, LogOut, UserCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function UserButton() {
	const router = useRouter();
	const { logout, user } = useAuth();

	const handleLogout = () => {
		logout();
		router.push("/");
	};

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					className="text-white cursor-pointer hover:bg-white/20 rounded-full p-0"
					aria-label="User menu"
				>
					{user?.profile_picture ? (
						user.profile_picture.startsWith('data:') ? (
							<img
								src={user.profile_picture}
								alt={user.name || "User"}
								className="h-8 w-8 rounded-full object-cover border-2 border-white/20"
							/>
						) : (
							<div className="relative h-8 w-8 rounded-full overflow-hidden border-2 border-white/20">
								<Image
									src={user.profile_picture}
									alt={user.name || "User"}
									fill
									className="object-cover"
									unoptimized={user.profile_picture.startsWith('http')}
								/>
							</div>
						)
					) : (
						<User className="h-5 w-5" />
					)}
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-40">
				<DropdownMenuItem
					onClick={() => router.push("/profile")}
					className="cursor-pointer"
				>
					<UserCircle className="mr-2 h-4 w-4" />
					Profile
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem
					onClick={handleLogout}
					className="cursor-pointer text-red-600 focus:text-red-600"
					variant="destructive"
				>
					<LogOut className="mr-2 h-4 w-4" />
					Logout
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
