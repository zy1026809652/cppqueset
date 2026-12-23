#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    double xp, yp, x1, y1, x2, y2;
    cin >> xp >> yp >> x1 >> y1 >> x2 >> y2;
    double vx = x2 - x1, vy = y2 - y1;
    double wx = xp - x1, wy = yp - y1;
    double cross = fabs(vx * wy - vy * wx);
    double len = sqrt(vx * vx + vy * vy);
    cout << fixed << setprecision(4) << (cross / len) << '\n';
    return 0;
}
