# Spike

A campus-focused prediction market platform designed to increase student engagement with Drake University athletics, campus events, and student culture through friendly competition and interactive predictions.

## Overview

Spike is a digital prediction platform that allows students and fans to predict the outcomes of Drake-specific events using a virtual currency system.

The goal is to make Drake events more exciting and engaging by allowing students to put their predictions to the test, compete with other members of the campus community, and track their performance over time.

Users can browse available prediction markets, place predictions on upcoming events, view potential outcomes, and see virtual winnings for correct predictions.

## Features

### Core Features

- User registration and account creation.
- Secure user authentication.
- User profiles and virtual currency portfolios.
- Browse available prediction markets.
- View individual market and event details.
- Place predictions using virtual currency.
- Track virtual currency balances and winnings.
- Admin market and event creation.
- Local Market Comments

### Basic Features

- Categories and search filters.
- Other user profiles.
- Prediction probabilities.
- Account settings.
- Transaction history.

### Potential Improvements

- Generability to other colleges and universities.
- Leaderboards displaying top-performing users.
- Social networking features.
- Achievements and rewards.
- Parlays and combined predictions.
- User-created prediction markets.

## Technology

### Third Party Service Integration

#### The Odds API

The application integrates with [The Odds API](https://the-odds-api.com/) to retrieve sports betting odds and event information. In specific, it populates the odds and generates the probability of events occuring. Drake sports are able to be pulled from this API, so that functionality is used.

## API Documentation

The backend provides REST API Information for authentication, user management, markets, transactions, and external API integration.

### Authentication / Auth.py

| Method | Endpoint | Description |
|---|---|---|
| POST | `/register` | Creates a new user profile. |
| POST | `/login` | Authenticates a user and creates an active session. |
| POST | `/logout` | Logs out the currently authenticated user. |

### User Information

| Method | Endpoint | Description |
|---|---|---|
| GET | `/me` | Retrieves the current user's profile and balance using the CurrentUser Resource. |

### Markets

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/markets` | Retrieves a list of all available markets. |
| POST | `/api/markets` | Creates a new market. |
| GET | `/api/markets/<string:market_id>` | Retrieves details for a specific market. |
| POST | `/api/markets/<string:market_id>/buy` | Executes a buy order for a specific market. |
| GET | `/api/portfolio` | Retrieves the authenticated user's current portfolio. |

## User Accounts & Security

The application includes an authentication system to protect user accounts and personal information.

Security considerations include:

- Secure password storage and authentication.
- Session management.
- Protected user information.
- Authorization for administrative endpoints.
- Input validation.
- Age verification.
- Secure transaction and balance management.

## Disclaimer

This project is intended to explore student engagement through prediction markets and virtual currency.

Any implementation involving real-money wagers, cash-outs, or gambling-related functionality must undergo appropriate legal, regulatory, and university policy review before deployment. Age verification alone does not establish legal authorization to operate a gambling platform.

## AI Help

AI was utilized for select portions of this project (including the layout of this README), comments about how the tool was used are denoted in comments in Line 1 of each file. This ensures full AI transparency for the development of the project.