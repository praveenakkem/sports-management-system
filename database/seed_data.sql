-- SportsHub - Sports Management System
-- Seed Data for MySQL 8.0
-- Demo Credentials:
--   Admin:  admin@sportshub.com / Admin@123
--   Player: player@sportshub.com / Player@123

USE sportshub_db;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE activity_logs;
TRUNCATE TABLE tournament_points;
TRUNCATE TABLE matches;
TRUNCATE TABLE tournament_teams;
TRUNCATE TABLE tournaments;
TRUNCATE TABLE team_join_requests;
TRUNCATE TABLE team_members;
TRUNCATE TABLE teams;
TRUNCATE TABLE players;
TRUNCATE TABLE sports;
TRUNCATE TABLE users;
TRUNCATE TABLE system_settings;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. System Settings
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
('default_win_points', '3', 'Default points awarded for a match win'),
('default_draw_points', '1', 'Default points awarded for a drawn match'),
('default_loss_points', '0', 'Default points awarded for a match loss'),
('allow_player_registration', 'true', 'Allow new players to self-register'),
('max_pending_requests_per_player', '5', 'Maximum concurrent pending team join requests per player');

-- 2. Users (bcrypt hashed passwords)
INSERT INTO users (id, full_name, email, password_hash, role, is_active) VALUES
(1, 'Alex Morgan (Admin)', 'admin@sportshub.com', '$2b$12$xuxl36YEMU3Ozoj.I7EtxucYGPcfV1jZMJK7DBSD8lkozrnqbnLLa', 'ADMIN', TRUE),
(2, 'Aarav Sharma', 'player@sportshub.com', '$2b$12$MBswpgIIwgAHXhKFhUFOQubFwZ3Ql9nvWD0RiyNpTQ9sqTp2VlcS.', 'PLAYER', TRUE),
(3, 'Rohit Verma', 'rohit@sportshub.com', '$2b$12$MBswpgIIwgAHXhKFhUFOQubFwZ3Ql9nvWD0RiyNpTQ9sqTp2VlcS.', 'PLAYER', TRUE),
(4, 'Arjun Nair', 'arjun@sportshub.com', '$2b$12$MBswpgIIwgAHXhKFhUFOQubFwZ3Ql9nvWD0RiyNpTQ9sqTp2VlcS.', 'PLAYER', TRUE),
(5, 'Priya Patel', 'priya@sportshub.com', '$2b$12$MBswpgIIwgAHXhKFhUFOQubFwZ3Ql9nvWD0RiyNpTQ9sqTp2VlcS.', 'PLAYER', TRUE),
(6, 'Vikram Singh', 'vikram@sportshub.com', '$2b$12$MBswpgIIwgAHXhKFhUFOQubFwZ3Ql9nvWD0RiyNpTQ9sqTp2VlcS.', 'PLAYER', TRUE),
(7, 'Sneha Reddy', 'sneha@sportshub.com', '$2b$12$MBswpgIIwgAHXhKFhUFOQubFwZ3Ql9nvWD0RiyNpTQ9sqTp2VlcS.', 'PLAYER', TRUE);

-- 3. Sports
INSERT INTO sports (id, name, description, category, players_required_per_team, max_players_allowed, sport_type, status) VALUES
(1, 'Cricket', '11-a-side bat-and-ball team sport played on a circular/oval field with a 22-yard pitch.', 'Outdoor Team', 11, 15, 'Team', 'Active'),
(2, 'Football', '11-a-side association football played across two 45-minute halves.', 'Outdoor Team', 11, 16, 'Team', 'Active'),
(3, 'Kabaddi', 'High-intensity contact team sport featuring 7 active players per side on mat.', 'Traditional', 7, 12, 'Team', 'Active'),
(4, 'Volleyball', '6-a-side court sport separated by a high net with three-hit rallies.', 'Indoor Court', 6, 12, 'Team', 'Active'),
(5, 'Basketball', '5-a-side fast-paced court sport played across four quarters.', 'Indoor Court', 5, 12, 'Team', 'Active'),
(6, 'Badminton', 'Racket sport played as singles (1) or doubles (2) across a center net.', 'Racket', 1, 2, 'Individual', 'Active');

-- 4. Players
INSERT INTO players (id, user_id, full_name, email, phone_number, age, gender, city, preferred_sport_id, profile_image, registration_date, status) VALUES
(1, 2, 'Aarav Sharma', 'player@sportshub.com', '+91-9876543210', 24, 'Male', 'Mumbai', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Aarav%20Sharma', '2026-07-12', 'Active'),
(2, 3, 'Rohit Verma', 'rohit@sportshub.com', '+91-9876543211', 26, 'Male', 'Delhi', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Rohit%20Verma', '2026-07-18', 'Active'),
(3, 4, 'Arjun Nair', 'arjun@sportshub.com', '+91-9876543212', 23, 'Male', 'Kochi', 2, 'https://api.dicebear.com/9.x/initials/svg?seed=Arjun%20Nair', '2026-08-03', 'Active'),
(4, 5, 'Priya Patel', 'priya@sportshub.com', '+91-9876543213', 22, 'Female', 'Ahmedabad', 6, 'https://api.dicebear.com/9.x/initials/svg?seed=Priya%20Patel', '2026-08-14', 'Active'),
(5, 6, 'Vikram Singh', 'vikram@sportshub.com', '+91-9876543214', 27, 'Male', 'Jaipur', 3, 'https://api.dicebear.com/9.x/initials/svg?seed=Vikram%20Singh', '2026-08-22', 'Active'),
(6, 7, 'Sneha Reddy', 'sneha@sportshub.com', '+91-9876543215', 21, 'Female', 'Hyderabad', 4, 'https://api.dicebear.com/9.x/initials/svg?seed=Sneha%20Reddy', '2026-09-02', 'Active'),
(7, NULL, 'Karan Malhotra', 'karan.m@sportshub.com', '+91-9876543216', 25, 'Male', 'Chandigarh', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Karan%20Malhotra', '2026-09-10', 'Active'),
(8, NULL, 'Devansh Joshi', 'devansh.j@sportshub.com', '+91-9876543217', 24, 'Male', 'Pune', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Devansh%20Joshi', '2026-09-15', 'Active'),
(9, NULL, 'Siddharth Rao', 'siddharth.r@sportshub.com', '+91-9876543218', 22, 'Male', 'Bengaluru', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Siddharth%20Rao', '2026-09-20', 'Active'),
(10, NULL, 'Manish Tiwari', 'manish.t@sportshub.com', '+91-9876543219', 28, 'Male', 'Lucknow', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Manish%20Tiwari', '2026-09-25', 'Active'),
(11, NULL, 'Kabir Khanna', 'kabir.k@sportshub.com', '+91-9876543220', 23, 'Male', 'Mumbai', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Kabir%20Khanna', '2026-10-02', 'Active'),
(12, NULL, 'Nikhil Deshmukh', 'nikhil.d@sportshub.com', '+91-9876543221', 25, 'Male', 'Nagpur', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Nikhil%20Deshmukh', '2026-10-08', 'Active'),
(13, NULL, 'Riya Banerjee', 'riya.b@sportshub.com', '+91-9876543222', 21, 'Female', 'Kolkata', 2, 'https://api.dicebear.com/9.x/initials/svg?seed=Riya%20Banerjee', '2026-10-12', 'Active'),
(14, NULL, 'Zaid Khan', 'zaid.k@sportshub.com', '+91-9876543223', 24, 'Male', 'Mumbai', 2, 'https://api.dicebear.com/9.x/initials/svg?seed=Zaid%20Khan', '2026-10-18', 'Active'),
(15, NULL, 'Ishaan Kapoor', 'ishaan.k@sportshub.com', '+91-9876543224', 22, 'Male', 'Delhi', 2, 'https://api.dicebear.com/9.x/initials/svg?seed=Ishaan%20Kapoor', '2026-10-25', 'Active'),
(16, NULL, 'Ananya Iyer', 'ananya.i@sportshub.com', '+91-9876543225', 20, 'Female', 'Chennai', 5, 'https://api.dicebear.com/9.x/initials/svg?seed=Ananya%20Iyer', '2026-11-01', 'Active'),
(17, NULL, 'Rohan Kulkarni', 'rohan.k@sportshub.com', '+91-9876543226', 26, 'Male', 'Pune', 5, 'https://api.dicebear.com/9.x/initials/svg?seed=Rohan%20Kulkarni', '2026-11-05', 'Active'),
(18, NULL, 'Meera Menon', 'meera.m@sportshub.com', '+91-9876543227', 23, 'Female', 'Kochi', 4, 'https://api.dicebear.com/9.x/initials/svg?seed=Meera%20Menon', '2026-11-11', 'Active'),
(19, NULL, 'Deepak Hooda', 'deepak.h@sportshub.com', '+91-9876543228', 25, 'Male', 'Rohtak', 3, 'https://api.dicebear.com/9.x/initials/svg?seed=Deepak%20Hooda', '2026-11-16', 'Active'),
(20, NULL, 'Suresh Raina', 'suresh.r@sportshub.com', '+91-9876543229', 29, 'Male', 'Ghaziabad', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Suresh%20Raina', '2026-11-22', 'Active'),
(21, NULL, 'Tarun Gill', 'tarun.g@sportshub.com', '+91-9876543230', 22, 'Male', 'Mohali', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Tarun%20Gill', '2026-11-28', 'Active'),
(22, NULL, 'Varun Chawla', 'varun.c@sportshub.com', '+91-9876543231', 24, 'Male', 'Noida', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Varun%20Chawla', '2026-12-02', 'Active'),
(23, NULL, 'Aditya Bose', 'aditya.b@sportshub.com', '+91-9876543232', 23, 'Male', 'Kolkata', 2, 'https://api.dicebear.com/9.x/initials/svg?seed=Aditya%20Bose', '2026-12-04', 'Active'),
(24, NULL, 'Neha Saxena', 'neha.s@sportshub.com', '+91-9876543233', 21, 'Female', 'Bhopal', 5, 'https://api.dicebear.com/9.x/initials/svg?seed=Neha%20Saxena', '2026-12-06', 'Active'),
(25, NULL, 'Pranav Mehta', 'pranav.m@sportshub.com', '+91-9876543234', 25, 'Male', 'Surat', 3, 'https://api.dicebear.com/9.x/initials/svg?seed=Pranav%20Mehta', '2026-12-08', 'Active'),
(26, NULL, 'Gaurav Bhatia', 'gaurav.b@sportshub.com', '+91-9876543235', 27, 'Male', 'Gurugram', 1, 'https://api.dicebear.com/9.x/initials/svg?seed=Gaurav%20Bhatia', '2026-12-10', 'Active');

-- 5. Teams
-- Notice capacity matches sport rules (e.g., Cricket 11, Football 11, Kabaddi 7, Volleyball 6, Basketball 5, Badminton 2)
INSERT INTO teams (id, name, sport_id, captain_id, max_capacity, description, created_date, status) VALUES
(1, 'Cricket Warriors', 1, 1, 11, 'Aggressive all-round cricket squad from Mumbai & Pune.', '2026-08-01', 'Active'),
(2, 'Royal Strikers XI', 1, 20, 11, 'Disciplined bowling-heavy cricket franchise.', '2026-08-05', 'Active'),
(3, 'Football Kings', 2, 3, 11, 'High-pressing possession football club.', '2026-08-10', 'Active'),
(4, 'Metro United FC', 2, 13, 11, 'Counter-attacking urban football club.', '2026-08-12', 'Active'),
(5, 'Kabaddi Titans', 3, 5, 7, 'Explosive raiding and ankle-hold defense squad.', '2026-09-01', 'Active'),
(6, 'Deccan Raiders', 3, 19, 7, 'Tactical kabaddi squad from the Deccan circuit.', '2026-09-05', 'Active'),
(7, 'Volleyball Aces', 4, 6, 6, 'Fast-tempo indoor volleyball champions.', '2026-09-12', 'Active'),
(8, 'Basketball Hoops', 5, 16, 5, 'Perimeter-shooting 5-on-5 basketball unit.', '2026-10-01', 'Active'),
(9, 'Court Mavericks', 5, 17, 5, 'High-energy fast-break basketball team.', '2026-10-05', 'Active'),
(10, 'Shuttle Masters', 6, 4, 2, 'Doubles badminton pair competing in national circuit.', '2026-10-15', 'Active');

-- 6. Team Members
-- Cricket Warriors: 8/11 players (leaves 3 open slots for join requests/testing!)
INSERT INTO team_members (team_id, player_id, sport_id, role_in_team, is_active) VALUES
(1, 1, 1, 'Captain', TRUE),
(1, 2, 1, 'Vice Captain', TRUE),
(1, 7, 1, 'Opening Batsman', TRUE),
(1, 8, 1, 'All-Rounder', TRUE),
(1, 9, 1, 'Wicket Keeper', TRUE),
(1, 10, 1, 'Fast Bowler', TRUE),
(1, 11, 1, 'Spin Bowler', TRUE),
(1, 12, 1, 'Middle Order', TRUE),

-- Royal Strikers XI: 4/11 players (also open for requests)
(2, 20, 1, 'Captain', TRUE),
(2, 21, 1, 'Opening Batsman', TRUE),
(2, 22, 1, 'Fast Bowler', TRUE),
(2, 26, 1, 'All-Rounder', TRUE),

-- Football Kings: 4/11 players
(3, 3, 2, 'Captain', TRUE),
(3, 14, 2, 'Midfielder', TRUE),
(3, 15, 2, 'Striker', TRUE),
(3, 23, 2, 'Goalkeeper', TRUE),

-- Metro United FC: 1/11 players
(4, 13, 2, 'Captain', TRUE),

-- Kabaddi Titans: 2/7 players
(5, 5, 3, 'Captain', TRUE),
(5, 25, 3, 'Raider', TRUE),

-- Deccan Raiders: 1/7 players
(6, 19, 3, 'Captain', TRUE),

-- Volleyball Aces: 2/6 players
(7, 6, 4, 'Captain', TRUE),
(7, 18, 4, 'Setter', TRUE),

-- Basketball Hoops: 2/5 players
(8, 16, 5, 'Captain', TRUE),
(8, 24, 5, 'Point Guard', TRUE),

-- Court Mavericks: 1/5 players
(9, 17, 5, 'Captain', TRUE),

-- Shuttle Masters: 1/2 players
(10, 4, 6, 'Captain', TRUE);

-- 7. Team Join Requests
INSERT INTO team_join_requests (team_id, player_id, message, status, reviewed_by, reviewed_at) VALUES
(3, 1, 'Looking to play weekend football as a winger.', 'Pending', NULL, NULL),
(7, 4, 'Experienced setter interested in indoor volleyball.', 'Pending', NULL, NULL),
(5, 3, 'Strong defender looking to try Kabaddi.', 'Pending', NULL, NULL),
(1, 20, 'Would love to join Cricket Warriors.', 'Rejected', 1, '2026-11-10 10:30:00'),
(8, 24, 'Point guard ready for Basketball Hoops.', 'Approved', 1, '2026-12-07 14:15:00');

-- 8. Tournaments
INSERT INTO tournaments (id, name, sport_id, start_date, end_date, venue, description, max_teams, registration_deadline, status, win_points, draw_points, loss_points) VALUES
(1, 'Premier Cricket Championship 2026', 1, '2026-11-20', '2026-12-28', 'Wankhede Sports Complex, Mumbai', 'Annual premier T20 cricket championship featuring top regional clubs.', 8, '2026-11-15', 'Ongoing', 2, 1, 0),
(2, 'Winter Football Super Cup', 2, '2026-12-18', '2027-01-15', 'National Athletics Stadium, Delhi', 'Knockout and league format football tournament for city champions.', 8, '2026-12-16', 'Registration Open', 3, 1, 0),
(3, 'Pro Kabaddi Invitational', 3, '2027-01-05', '2027-01-25', 'Indira Gandhi Indoor Arena, Jaipur', 'High-intensity indoor kabaddi invitational series.', 6, '2026-12-30', 'Upcoming', 3, 1, 0),
(4, 'City Slam Basketball League', 5, '2026-10-10', '2026-11-15', 'Kanteerava Indoor Court, Bengaluru', 'Completed autumn 5v5 basketball showcase.', 4, '2026-10-05', 'Completed', 2, 1, 0);

-- 9. Tournament Teams
INSERT INTO tournament_teams (tournament_id, team_id, status) VALUES
(1, 1, 'Registered'),
(1, 2, 'Registered'),
(2, 3, 'Registered'),
(2, 4, 'Registered'),
(3, 5, 'Registered'),
(3, 6, 'Registered'),
(4, 8, 'Registered'),
(4, 9, 'Registered');

-- 10. Matches (Mix of Completed and Scheduled Upcoming)
INSERT INTO matches (id, tournament_id, sport_id, team_a_id, team_b_id, match_date, match_time, venue, team_a_score, team_b_score, winner_team_id, is_draw, status, notes) VALUES
(1, 1, 1, 1, 2, '2026-11-24', '16:00:00', 'Wankhede Sports Complex, Mumbai', 184, 172, 1, FALSE, 'Completed', 'Cricket Warriors defended 184 in a thrilling final over.'),
(2, 1, 1, 2, 1, '2026-12-03', '19:00:00', 'Wankhede Sports Complex, Mumbai', 165, 165, NULL, TRUE, 'Completed', 'Scores tied at 165 apiece after 20 overs.'),
(3, 4, 5, 8, 9, '2026-10-22', '18:30:00', 'Kanteerava Indoor Court, Bengaluru', 82, 74, 8, FALSE, 'Completed', 'Basketball Hoops dominated the 4th quarter.'),
(4, 4, 5, 9, 8, '2026-11-05', '18:30:00', 'Kanteerava Indoor Court, Bengaluru', 79, 86, 8, FALSE, 'Completed', 'Basketball Hoops sealed the series 2-0.'),
(5, 1, 1, 1, 2, '2026-12-20', '16:30:00', 'Wankhede Sports Complex, Mumbai', NULL, NULL, NULL, FALSE, 'Scheduled', 'Decider league clash before playoffs.'),
(6, 2, 2, 3, 4, '2026-12-22', '18:00:00', 'National Athletics Stadium, Delhi', NULL, NULL, NULL, FALSE, 'Scheduled', 'Opening match of Winter Football Super Cup.'),
(7, 3, 3, 5, 6, '2027-01-06', '20:00:00', 'Indira Gandhi Indoor Arena, Jaipur', NULL, NULL, NULL, FALSE, 'Scheduled', 'Season opener on the Jaipur mat.');

-- 11. Tournament Points (Consistent with completed matches above)
INSERT INTO tournament_points (tournament_id, team_id, matches_played, wins, losses, draws, points, score_for, score_against) VALUES
(1, 1, 2, 1, 0, 1, 3, 349, 337),
(1, 2, 2, 0, 1, 1, 1, 337, 349),
(2, 3, 0, 0, 0, 0, 0, 0, 0),
(2, 4, 0, 0, 0, 0, 0, 0, 0),
(3, 5, 0, 0, 0, 0, 0, 0, 0),
(3, 6, 0, 0, 0, 0, 0, 0, 0),
(4, 8, 2, 2, 0, 0, 4, 168, 153),
(4, 9, 2, 0, 2, 0, 0, 153, 168);

-- 12. Activity Logs
INSERT INTO activity_logs (user_id, action, entity_type, entity_id, description) VALUES
(1, 'CREATE', 'SPORT', 1, 'Configured Cricket with 11 required players and 15 max squad size.'),
(1, 'CREATE', 'TOURNAMENT', 1, 'Launched Premier Cricket Championship 2026.'),
(1, 'RESULT', 'MATCH', 1, 'Recorded result: Cricket Warriors (184) defeated Royal Strikers XI (172).'),
(1, 'RESULT', 'MATCH', 2, 'Recorded draw: Royal Strikers XI (165) tied with Cricket Warriors (165).'),
(1, 'APPROVE', 'TEAM_REQUEST', 5, 'Approved Neha Saxena to join Basketball Hoops.'),
(2, 'REQUEST', 'TEAM_REQUEST', 1, 'Aarav Sharma requested to join Football Kings.'),
(1, 'SCHEDULE', 'MATCH', 6, 'Scheduled Football Kings vs Metro United FC for 2026-12-22.');
