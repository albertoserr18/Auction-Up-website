"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import UserButton from "@/components/UserButton";
import InboxButton from "@/components/InboxButton";
import { categoryApi, Category } from "@/lib/api";
import { usePathname, useRouter } from "next/navigation";

export function Navbar() {
	const [searchValue, setSearchValue] = useState("");
	const [categories, setCategories] = useState<Category[]>([]);
	const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
	const { isAuthenticated, isLoading } = useAuth();
	const pathname = usePathname();
	const router = useRouter();

	useEffect(() => {
		loadCategories();
	}, []);

	// Clear selected category when navigating to home page
	useEffect(() => {
		if (pathname === "/") {
			setSelectedCategory(null);
		}
	}, [pathname]);

	// Listen for custom event to clear category selection (from Footer)
	useEffect(() => {
		const handleClearSelection = () => {
			setSelectedCategory(null);
		};
		
		window.addEventListener("clearCategorySelection", handleClearSelection);
		return () => {
			window.removeEventListener("clearCategorySelection", handleClearSelection);
		};
	}, []);

	// Default categories to show in navigation
	const DEFAULT_CATEGORIES = [
		"Electronics",
		"Jewelry",
		"Shoes",
		"Toys",
		"Collectibles",
		"Art",
		"Cars",
		"Clothing",
		"Furniture",
		"Sports & Outdoors"
	];

	const loadCategories = async () => {
		try {
			const categoriesData = await categoryApi.getCategories();
			// Filter to only show default categories
			const defaultCategories = categoriesData.filter((cat) =>
				DEFAULT_CATEGORIES.includes(cat.name)
			);
			// Sort to match DEFAULT_CATEGORIES order
			const sortedCategories = DEFAULT_CATEGORIES.map((name) =>
				defaultCategories.find((cat) => cat.name === name)
			).filter((cat): cat is Category => cat !== undefined);
			
			setCategories(sortedCategories);
		} catch (error) {
			console.error("Error loading categories:", error);
		}
	};

	const handleSearch = (e: React.FormEvent) => {
		e.preventDefault();
		if (searchValue.trim()) {
			router.push(`/search?q=${encodeURIComponent(searchValue.trim())}`);
		}
	};

	const clearSearch = () => {
		setSearchValue("");
	};

	return (
		<>
			{/* Top Header Bar */}
			<header className="w-full bg-blue-400 px-6 py-4">
				<nav className="flex items-center justify-between gap-4 w-full">
					{/* Logo/Title - Left */}
					<Link 
						href="/" 
						className="flex-shrink-0"
						onClick={() => setSelectedCategory(null)}
					>
						<h1 className="text-3xl font-bold text-white">Auction Up</h1>
					</Link>

					{/* Search Bar - Center */}
					<form
						onSubmit={handleSearch}
						className="flex items-center gap-2 flex-1 justify-center max-w-2xl mx-auto"
					>
						<div className="relative w-full max-w-xl">
							<Input
								type="text"
								placeholder="Search auctions..."
								value={searchValue}
								onChange={(e) => setSearchValue(e.target.value)}
								className="w-full rounded-lg bg-transparent text-white placeholder:text-white pr-10 pl-4 py-3 text-base border-2 border-white shadow-sm focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-0 focus-visible:outline-none focus-visible:border-white"
							/>
							{searchValue && (
								<button
									type="button"
									onClick={clearSearch}
									className="absolute right-12 top-1/2 -translate-y-1/2 text-white hover:text-gray-200 cursor-pointer"
									aria-label="Clear search"
								>
									<X className="h-4 w-4" />
								</button>
							)}
							<button
								type="submit"
								className="absolute right-3 top-1/2 -translate-y-1/2 text-white hover:text-gray-200 cursor-pointer"
								aria-label="Search auctions"
							>
								<Search className="h-5 w-5" />
							</button>
						</div>
					</form>

					{/* Action Buttons - Right */}
					<div className="flex items-center gap-3 flex-shrink-0">
						{!isLoading && (
							<>
								{isAuthenticated ? (
									<>
										<InboxButton />
										<UserButton />
									</>
								) : (
									<>
										<Link href="/sign-in">
											<Button
												type="button"
												className="rounded-lg bg-transparent text-white cursor-pointer border-0 hover:bg-blue-300 px-4 py-2 font-medium"
											>
												Sign in
											</Button>
										</Link>
										<Link href="/sign-up">
											<Button
												type="button"
												className="rounded-lg bg-blue-900 text-white cursor-pointer border-0 hover:bg-blue-800 px-4 py-2 font-medium"
											>
												Register
											</Button>
										</Link>
									</>
								)}
							</>
						)}
					</div>
				</nav>
			</header>

			{/* Category Navigation Bar */}
			{pathname === "/" && categories.length > 0 && (
				<div className="w-full bg-blue-200 border-b border-blue-300">
					<div className="container mx-auto px-6">
						<nav className="flex items-center justify-center gap-6 overflow-x-auto py-3">
							{categories.map((category) => (
								<button
									key={category.id}
									onClick={() => {
										setSelectedCategory(category.id);
										// Scroll to category section on home page
										const element = document.getElementById(`category-${category.id}`);
										if (element) {
											element.scrollIntoView({ behavior: "smooth", block: "start" });
										}
									}}
									className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
										selectedCategory === category.id
											? "bg-blue-900 text-white"
											: "text-blue-900 hover:bg-blue-300"
									}`}
								>
									{category.name}
								</button>
							))}
						</nav>
					</div>
				</div>
			)}
		</>
	);
}
