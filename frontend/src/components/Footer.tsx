"use client";

import Link from "next/link";
import { Instagram, Twitter, Facebook, Linkedin } from "lucide-react";

export function Footer() {
	const handleLogoClick = () => {
		// Dispatch custom event to clear category selection in Navbar
		window.dispatchEvent(new CustomEvent("clearCategorySelection"));
	};
	return (
		<footer className="w-full bg-blue-400 relative">
			<div className="container mx-auto px-6 py-8">
				<div className="flex items-start justify-between gap-8">
					{/* Logo Section - Left (Darker Blue Block) */}
					<div className="flex-shrink-0">
						<Link href="/" onClick={handleLogoClick}>
							<div className="bg-blue-600 px-6 py-4 rounded-lg flex items-center gap-3 hover:bg-blue-700 transition-colors">
								{/* Custom Logo - You can replace this with an image */}
								{/* Option 1: Use SVG inline (current) */}
								<div className="relative">
									<svg
										width="72"
										height="72"
										viewBox="0 0 48 48"
										fill="none"
										xmlns="http://www.w3.org/2000/svg"
										className="text-white"
									>
										{/* Paddle Head (Circle) */}
										<circle
											cx="24"
											cy="16"
											r="12"
											stroke="currentColor"
											strokeWidth="2"
											fill="none"
										/>
										{/* "00" Text */}
										<text
											x="24"
											y="20"
											textAnchor="middle"
											className="text-sm font-bold fill-current"
											fontSize="12"
										>
											00
										</text>
										{/* Handle */}
										<rect
											x="22"
											y="28"
											width="4"
											height="16"
											stroke="currentColor"
											strokeWidth="2"
											fill="none"
											rx="2"
										/>
									</svg>
								</div>
								{/* Option 2: Use image file (uncomment to use) */}
								{/* <Image
									src="/logo.svg"
									alt="Auction Up Logo"
									width={48}
									height={48}
									className="text-white"
								/> */}
								{/* "AUCTION UP" Text */}
								<div className="flex flex-col">
									<span className="text-white font-bold text-xl leading-tight">
										AUCTION
									</span>
									<span className="text-white font-bold text-xl leading-tight">
										UP
									</span>
								</div>
							</div>
						</Link>
					</div>

					{/* Social Media Icons - Right */}
					<div className="flex flex-col gap-3 flex-shrink-0">
						<Link
							href="https://instagram.com"
							target="_blank"
							rel="noopener noreferrer"
							className="text-gray-700 hover:text-gray-900 transition-colors"
							aria-label="Instagram"
						>
							<Instagram className="h-6 w-6" />
						</Link>
						<Link
							href="https://twitter.com"
							target="_blank"
							rel="noopener noreferrer"
							className="text-gray-700 hover:text-gray-900 transition-colors"
							aria-label="Twitter"
						>
							<Twitter className="h-6 w-6" />
						</Link>
						<Link
							href="https://facebook.com"
							target="_blank"
							rel="noopener noreferrer"
							className="text-gray-700 hover:text-gray-900 transition-colors"
							aria-label="Facebook"
						>
							<Facebook className="h-6 w-6" />
						</Link>
						<Link
							href="https://linkedin.com"
							target="_blank"
							rel="noopener noreferrer"
							className="text-gray-700 hover:text-gray-900 transition-colors"
							aria-label="LinkedIn"
						>
							<Linkedin className="h-6 w-6" />
						</Link>
					</div>
				</div>

				{/* Copyright - Bottom Left */}
				<div className="mt-6">
					<p className="text-gray-600 text-sm">Auction up©</p>
				</div>
			</div>
		</footer>
	);
}

