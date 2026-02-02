"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { categoryApi, auctionApi, Category, Auction } from "@/lib/api";
import { CountUp } from "@/components/CountUp";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useAuth } from "@/contexts/AuthContext";

// Limit auctions per category to improve performance
const MAX_AUCTIONS_PER_CATEGORY = 20;

// Default categories to show on home page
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

export default function Home() {
	const router = useRouter();
	const { token } = useAuth();
	const [categories, setCategories] = useState<Category[]>([]);
	const [auctionsByCategory, setAuctionsByCategory] = useState<Record<number, Auction[]>>({});
	const [loadingCategories, setLoadingCategories] = useState(true);
	const [loadingAuctions, setLoadingAuctions] = useState<Record<number, boolean>>({});

	// Set up WebSocket connection for real-time updates
	useWebSocket({
		token: token || null,
		onMessage: (event) => {
			if (event.type === "auction_created") {
				// New auction created - reload auctions for the relevant category
				const newAuction: Auction = event.data;
				setAuctionsByCategory((prev) => {
					const updated = { ...prev };
					if (updated[newAuction.category_id]) {
						// Check if auction already exists (avoid duplicates)
						const exists = updated[newAuction.category_id].some(
							(a) => a.id === newAuction.id
						);
						if (!exists) {
							updated[newAuction.category_id] = [
								...updated[newAuction.category_id],
								newAuction,
							];
						}
					}
					return updated;
				});
			} else if (event.type === "auction_updated") {
				// Auction updated (e.g., new bid placed)
				const updatedAuction: Auction = event.data;
				setAuctionsByCategory((prev) => {
					const updated = { ...prev };
					if (updated[updatedAuction.category_id]) {
						updated[updatedAuction.category_id] = updated[
							updatedAuction.category_id
						].map((a) =>
							a.id === updatedAuction.id ? updatedAuction : a
						);
					}
					return updated;
				});
			}
		},
	});

	useEffect(() => {
		loadCategories();
	}, []);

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
			setLoadingCategories(false);
			
			// Load auctions for all categories in parallel
			if (sortedCategories.length > 0) {
				loadAuctionsForCategories(sortedCategories);
			}
		} catch (error) {
			console.error("Error loading categories:", error);
			setLoadingCategories(false);
		}
	};

	const loadAuctionsForCategories = async (categoriesData: Category[]) => {
		// Initialize loading states
		const initialLoading: Record<number, boolean> = {};
		categoriesData.forEach(cat => {
			initialLoading[cat.id] = true;
		});
		setLoadingAuctions(initialLoading);
		
		// Load all categories in parallel and update state as each resolves
		// This provides progressive loading - categories appear as they load
		categoriesData.forEach(async (category) => {
			try {
				const auctions = await auctionApi.getAuctionsByCategory(category.id);
				// Filter out expired auctions (end_time is in the past)
				const now = new Date().getTime();
				const activeAuctions = auctions
					.filter((auction) => {
						if (!auction.end_time) return false;
						const endTime = new Date(auction.end_time).getTime();
						return endTime > now;
					})
					// Sort by current_bid descending and limit to top auctions
					.sort((a, b) => b.current_bid - a.current_bid)
					.slice(0, MAX_AUCTIONS_PER_CATEGORY);
				
				// Update state immediately as this category loads
				setAuctionsByCategory((prev) => ({
					...prev,
					[category.id]: activeAuctions,
				}));
				setLoadingAuctions((prev) => ({
					...prev,
					[category.id]: false,
				}));
			} catch (error) {
				console.error(`Error loading auctions for category ${category.id}:`, error);
				// Set empty array on error
				setAuctionsByCategory((prev) => ({
					...prev,
					[category.id]: [],
				}));
				setLoadingAuctions((prev) => ({
					...prev,
					[category.id]: false,
				}));
			}
		});
	};

	const handleAuctionClick = useCallback((auctionId: number) => {
		router.push(`/auction/${auctionId}`);
	}, [router]);

	// Memoize categories with auctions to avoid unnecessary re-renders
	const categoriesWithAuctions = useMemo(() => {
		return categories.filter(category => {
			const auctions = auctionsByCategory[category.id] || [];
			return auctions.length > 0;
		});
	}, [categories, auctionsByCategory]);

	return (
		<div className="min-h-screen bg-gray-900">
			{/* Main Content - Category Sections */}
			<div className="container mx-auto px-6 py-8">
				{loadingCategories ? (
					<div className="text-center py-10">
						<p className="text-white">Loading categories...</p>
					</div>
				) : (
					<>
						{categories.map((category) => {
							const auctions = auctionsByCategory[category.id] || [];
							const isLoading = loadingAuctions[category.id] ?? false;

							// Hide category if it has no auctions and is not loading
							if (!isLoading && auctions.length === 0) {
								return null;
							}

							return (
								<div key={category.id} id={`category-${category.id}`} className="mb-12 scroll-mt-20">
									{/* Category Title */}
									<h2 className="text-3xl font-bold text-white mb-6">{category.name}</h2>

									{/* Loading state for this category */}
									{isLoading && auctions.length === 0 ? (
										<div className="text-center py-8">
											<p className="text-gray-400">Loading auctions...</p>
										</div>
									) : (
										<>
											{/* Horizontally Scrollable Auctions */}
											<div className="overflow-x-auto pb-4">
												<div className="flex gap-6 min-w-max">
													{auctions.map((auction) => (
										<div
											key={auction.id}
											onClick={() => handleAuctionClick(auction.id)}
											className="flex-shrink-0 w-64 cursor-pointer group"
										>
											<div className="bg-gray-800 rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
												{/* Auction Image */}
												<div className="w-full h-48 bg-gray-700 overflow-hidden relative">
													{auction.images && auction.images.length > 0 ? (
														auction.images[0].startsWith('data:') ? (
															<img
																src={auction.images[0]}
																alt={auction.title}
																className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
																loading="lazy"
															/>
														) : (
															<Image
																src={auction.images[0]}
																alt={auction.title}
																fill
																className="object-cover group-hover:scale-105 transition-transform duration-300"
																loading="lazy"
																unoptimized={auction.images[0].startsWith('http')}
															/>
														)
													) : (
														<div className="w-full h-full flex items-center justify-center text-gray-500">
															No Image
														</div>
													)}
												</div>

												{/* Auction Info */}
												<div className="p-4">
													<h3 className="text-lg font-semibold text-white mb-2 line-clamp-2">
														{auction.title}
													</h3>
													<div className="flex items-center justify-between mb-2">
														<span className="text-sm text-gray-400">Highest Bid:</span>
														<span className="text-lg font-bold text-white">
															<CountUp value={auction.current_bid} prefix="$" decimals={2} />
														</span>
													</div>
													{auction.seller && auction.seller_id && (
														<div 
															className="flex items-center gap-2 mt-2 pt-2 border-t border-gray-700 cursor-pointer hover:opacity-80 transition-opacity"
															onClick={(e) => {
																e.stopPropagation();
																e.preventDefault();
																router.push(`/user/${auction.seller_id}`);
															}}
														>
														<div className="w-6 h-6 rounded-full bg-gray-700 flex items-center justify-center overflow-hidden flex-shrink-0 relative">
															{auction.seller.profile_picture ? (
																auction.seller.profile_picture.startsWith('data:') ? (
																	<img
																		src={auction.seller.profile_picture}
																		alt={auction.seller.name}
																		className="w-full h-full object-cover"
																	/>
																) : (
																	<Image
																		src={auction.seller.profile_picture}
																		alt={auction.seller.name}
																		fill
																		className="object-cover"
																		unoptimized={auction.seller.profile_picture.startsWith('http')}
																	/>
																)
															) : (
																<span className="text-xs text-gray-400">U</span>
															)}
														</div>
															<span className="text-xs text-gray-400 truncate">
																{auction.seller.name}
															</span>
														</div>
													)}
												</div>
											</div>
										</div>
													))}
												</div>
											</div>
										</>
									)}
								</div>
							);
						})}

						{/* Show message if no auctions at all */}
						{!loadingCategories && categories.length > 0 && categoriesWithAuctions.length === 0 && (
							<div className="text-center py-12">
								<p className="text-gray-400 text-lg">No auctions available at the moment.</p>
							</div>
						)}
					</>
				)}
			</div>
		</div>
	);
}
